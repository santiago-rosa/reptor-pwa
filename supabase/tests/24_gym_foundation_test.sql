-- P36.1: gym foundation. Only the app admin creates gyms and links each to its owner by email,
-- and only the admin lists every gym. Gyms and memberships are read under RLS and written only
-- through the RPCs. Actors: admin AD; owner O (an athlete: owners needn't be coaches); coach K and
-- member M of O's gym (added directly: joining is P36.2); O2, a second owner; S, a stranger coach.
begin;
\ir _helpers.psql

select plan(46);

select tests.create_user('p361_ad');
select tests.create_user('p361_o');
select tests.create_user('p361_o2');
select tests.create_user('p361_k', true);
select tests.create_user('p361_m');
select tests.create_user('p361_s', true);
insert into public.app_admins (user_id) values (tests.uid('p361_ad'));

-- Nobody but the admin creates a gym
select tests.act_as('p361_s');
select throws_ok($$ select public.admin_create_organization('Sneaky Gym') $$, '42501', 'Not allowed', 'C1 a coach cannot create a gym');
select throws_ok($$ insert into public.organizations (name) values ('Sneaky Gym') $$, '42501', null, 'C2 ... not even directly');
select tests.act_as('p361_o');
select throws_ok($$ select public.admin_create_organization('My Gym', 'p361_o@test.local') $$, '42501', 'Not allowed', 'C3 nor a future owner');
select tests.act_as_anon();
select throws_ok($$ select public.admin_create_organization('Anon Gym') $$, '42501', null, 'C4 nor anon');
select throws_ok($$ select * from public.admin_list_organizations() $$, '42501', null, 'C5 anon cannot list gyms');

-- The admin creates gyms
select tests.act_as('p361_ad');
select throws_ok($$ select public.admin_create_organization('   ') $$, '22023', 'Gym name is required', 'N1 a name is required');
select throws_ok($$ select public.admin_create_organization(repeat('x', 81)) $$, '22023', 'Gym name is too long', 'N2 at most 80 characters');
select throws_ok($$ select public.admin_create_organization('Ghost Gym', 'nobody@test.local') $$, 'P0002', 'No account with that email',
  'N3 the owner must have an account (and nothing is created)');
select is((select count(*)::int from public.organizations where created_by = tests.uid('p361_ad')), 0, 'N4 ... no half-made gym is left');
select is((select name from public.admin_create_organization('  Iron Gym ', '  P361_O@test.local ')), 'Iron Gym',
  'N5 the admin creates a gym with its owner, name trimmed, email in any case');
select is((select name from public.admin_create_organization('Box Gym')), 'Box Gym', 'N6 ... or without an owner yet');

select tests.act_as_postgres();
-- Looked up by the creating admin, never by name alone: the integration suites commit gyms too
create temp table gym as select id from public.organizations where created_by = tests.uid('p361_ad') and name = 'Iron Gym';
create temp table box as select id from public.organizations where created_by = tests.uid('p361_ad') and name = 'Box Gym';
grant select on gym, box to authenticated;
select is((select (role, status)::text from public.organization_members where user_id = tests.uid('p361_o')), '(owner,active)',
  'N7 the linked account is the owner');
select is((select created_by from public.organizations where id = (select id from gym)), tests.uid('p361_ad'), 'N8 the gym records the admin who created it');
select is((select array_agg(action order by id)::text from public.organization_actions where org_id = (select id from gym)),
  '{create_gym,set_owner}', 'N9 the gym''s log records creation and owner');
select is((select array_agg(action order by id)::text from public.admin_actions where target_id = (select id from gym)),
  '{create_gym,set_gym_owner}', 'N10 ... and so does the admin log');

-- Linking and changing the owner
select tests.act_as('p361_ad');
select throws_ok($$ select public.admin_set_organization_owner((select id from box), 'p361_o@test.local') $$, '23505', 'That account already owns a gym',
  'O1 one owned gym per account');
select throws_ok($$ select public.admin_set_organization_owner(gen_random_uuid(), 'p361_o2@test.local') $$, 'P0002', 'Gym not found', 'O2 an unknown gym is refused');
select is(public.admin_set_organization_owner((select id from box), 'p361_o2@test.local'), tests.uid('p361_o2'), 'O3 the admin links an owner later');
select tests.act_as('p361_o');
select throws_ok($$ select public.admin_set_organization_owner((select id from gym), 'p361_o@test.local') $$, '42501', 'Not allowed', 'O4 an owner cannot change owners');
select tests.act_as_postgres();
insert into public.organization_members (org_id, user_id, role) values
  ((select id from gym), tests.uid('p361_k'), 'coach'),
  ((select id from gym), tests.uid('p361_m'), 'member');

-- Reading
select tests.act_as('p361_o');
select is((select array_agg(name)::text from public.organizations), '{"Iron Gym"}', 'R1 the owner reads their gym, not others');
select is((select count(*)::int from public.organization_members where org_id = (select id from gym)), 3, 'R2 ... and everyone in it');
select tests.act_as('p361_k');
select is((select count(*)::int from public.organization_members where org_id = (select id from gym)), 3, 'R3 a gym coach reads everyone in it');
select tests.act_as('p361_m');
select is((select name from public.organizations), 'Iron Gym', 'R4 a member reads their gym');
select is((select count(*)::int from public.organization_members), 1, 'R5 ... but only their own membership');
select tests.act_as('p361_s');
select is((select count(*)::int from public.organizations), 0, 'R6 a stranger reads no gym');
select is((select count(*)::int from public.organization_members), 0, 'R7 ... and no memberships');
select throws_ok($$ select * from public.organization_actions $$, '42501', null, 'R8 nobody reads the gym log through the API');
select throws_ok($$ select * from public.admin_list_organizations() $$, '42501', 'Not allowed', 'R9 only the admin lists every gym');

-- Writing only through RPCs, even for the owner
select tests.act_as('p361_o');
select throws_ok($$ update public.organizations set name = 'Renamed' $$, '42501', null, 'W1 the owner cannot edit the gym directly');
select throws_ok($$ insert into public.organization_members (org_id, user_id, role) values ((select id from gym), tests.uid('p361_s'), 'coach') $$,
  '42501', null, 'W2 ... nor add people directly');
select tests.act_as('p361_m');
select throws_ok($$ update public.organization_members set role = 'owner' $$, '42501', null, 'W3 a member cannot promote themselves');

-- The admin's view
select tests.act_as('p361_ad');
select is((select (owner_email, coaches, members)::text from public.admin_list_organizations() where org_id = (select id from gym)),
  '(p361_o@test.local,1,1)', 'V1 the admin sees each gym''s owner, coaches and members');
select is((select owner_email from public.admin_list_organizations() where org_id = (select id from box)), 'p361_o2@test.local',
  'V2 ... including an owner linked later');

-- Changing the owner keeps the previous one as a coach
select is(public.admin_set_organization_owner((select id from gym), 'p361_k@test.local'), tests.uid('p361_k'), 'O5 the admin hands the gym to its coach');
select tests.act_as_postgres();
select is((select array_agg(role order by role)::text from public.organization_members
           where org_id = (select id from gym) and user_id in (tests.uid('p361_o'), tests.uid('p361_k'))), '{coach,owner}',
  'O6 one owner at a time: the previous owner stays as a coach');
select tests.act_as('p361_ad');
select is((select (owner_email, coaches)::text from public.admin_list_organizations() where org_id = (select id from gym)),
  '(p361_k@test.local,1)', 'O7 the list follows the change');

-- Helpers the later stories build on
select tests.act_as('p361_k');
select is((private.is_org_owner((select id from gym)), private.is_org_staff((select id from gym)))::text, '(t,t)', 'H1 the owner is owner and staff');
select is(private.is_org_staff_of_member(tests.uid('p361_m'), (select id from gym)), true, 'H2 ... and staff of the member');
select tests.act_as('p361_o');
select is((private.is_org_owner((select id from gym)), private.is_org_staff((select id from gym)))::text, '(f,t)', 'H3 a coach is staff, not owner');
select is(private.is_org_staff_of_member(tests.uid('p361_k'), (select id from gym)), false, 'H4 the owner is not a member to coach');
select tests.act_as('p361_m');
select is((private.is_org_member((select id from gym)), private.is_org_staff((select id from gym)))::text, '(t,f)', 'H5 a member is a member, not staff');
select tests.act_as('p361_s');
select is((private.is_org_member((select id from gym)), private.is_org_staff_of_member(tests.uid('p361_m'), (select id from gym)))::text,
  '(f,f)', 'H6 a stranger is nothing');
select tests.act_as_postgres();
update public.organization_members set status = 'left', left_at = now() where user_id = tests.uid('p361_o');
select tests.act_as('p361_o');
select is(private.is_org_staff((select id from gym)), false, 'H7 a coach who left is no longer staff');
select is((select count(*)::int from public.organizations), 0, 'H8 ... and no longer reads the gym');

-- A returning account is promoted back in
select tests.act_as('p361_ad');
select lives_ok($$ select public.admin_set_organization_owner((select id from gym), 'p361_o@test.local') $$, 'O8 the admin makes an ex-coach the owner again');
select tests.act_as_postgres();
select is((select (role, status, left_at is null)::text from public.organization_members
           where org_id = (select id from gym) and user_id = tests.uid('p361_o')), '(owner,active,t)', 'O9 ... back as active owner');

select * from finish();
rollback;
