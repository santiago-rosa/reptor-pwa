-- P36.1: gym foundation. Only accounts the admin allows create a gym, and they become its owner.
-- Gyms, memberships and permissions are read under RLS and written only through the RPCs.
-- Actors: admin AD; owner O; coach K and member M of O's gym (added directly: joining is P36.2);
-- S, a stranger with Trainer Mode.
begin;
\ir _helpers.psql

select plan(44);

select tests.create_user('p361_ad');
select tests.create_user('p361_o', true);
select tests.create_user('p361_k', true);
select tests.create_user('p361_m');
select tests.create_user('p361_s', true);
insert into public.app_admins (user_id) values (tests.uid('p361_ad'));

-- Without the admin's permission nobody creates a gym
select tests.act_as('p361_o');
select is(public.can_create_organization(), false, 'C1 an account cannot create a gym by default');
select throws_ok($$ select public.create_organization('Iron Gym') $$, '42501', 'Not allowed to create a gym', 'C2 ... and the RPC refuses');
select throws_ok($$ insert into public.organizations (name) values ('Sneaky Gym') $$, '42501', null, 'C3 ... and so does a direct insert');
select throws_ok($$ insert into public.gym_creators (user_id) values (tests.uid('p361_o')) $$, '42501', null, 'C4 nobody grants themselves permission');

-- Only the admin grants it
select throws_ok($$ select public.admin_set_gym_creator(tests.uid('p361_o'), true) $$, '42501', 'Not allowed', 'G1 a coach cannot grant it');
select tests.act_as_anon();
select throws_ok($$ select public.admin_set_gym_creator(tests.uid('p361_o'), true) $$, '42501', null, 'G2 anon cannot');
select tests.act_as('p361_ad');
select is(public.admin_set_gym_creator(tests.uid('p361_o'), true), true, 'G3 the admin allows an account to create a gym');
select is(public.admin_set_gym_creator(tests.uid('p361_o'), true), true, 'G4 allowing twice is harmless');
select throws_ok($$ select public.admin_set_gym_creator(gen_random_uuid(), true) $$, 'P0002', 'Account not found', 'G5 an unknown account is refused');
select is((select (can_create, owned_org_id is null)::text from public.admin_get_gym_status(tests.uid('p361_o'))), '(t,t)',
  'G6 the admin sees the permission, no gym yet');

-- Creating
select tests.act_as('p361_o');
select is(public.can_create_organization(), true, 'N1 the allowed account can create a gym');
select throws_ok($$ select public.create_organization('   ') $$, '22023', 'Gym name is required', 'N2 a name is required');
select throws_ok($$ select public.create_organization(repeat('x', 81)) $$, '22023', 'Gym name is too long', 'N3 at most 80 characters');
select is((select name from public.create_organization('  Iron Gym  ')), 'Iron Gym', 'N4 the gym is created, name trimmed');
select is(public.can_create_organization(), false, 'N5 one owned gym per account for now');
select throws_ok($$ select public.create_organization('Second Gym') $$, '23505', 'You already own a gym', 'N6 ... a second is refused');

select tests.act_as_postgres();
create temp table gym as select id from public.organizations where created_by = tests.uid('p361_o');
grant select on gym to authenticated;
select is((select (role, status)::text from public.organization_members where user_id = tests.uid('p361_o')), '(owner,active)',
  'N7 the creator is the owner');
select is((select action from public.organization_actions where org_id = (select id from gym)), 'create_gym', 'N8 the creation is recorded');
select is((select array_agg(action order by id)::text from public.admin_actions where target_id = tests.uid('p361_o')), '{grant_gym,grant_gym}',
  'N9 the admin''s grants are recorded');
-- Staff and member, as joining (P36.2) will add them
insert into public.organization_members (org_id, user_id, role) values
  ((select id from gym), tests.uid('p361_k'), 'coach'),
  ((select id from gym), tests.uid('p361_m'), 'member');

-- Reading
select tests.act_as('p361_o');
select is((select name from public.organizations), 'Iron Gym', 'R1 the owner reads the gym');
select is((select count(*)::int from public.organization_members where org_id = (select id from gym)), 3, 'R2 ... and everyone in it');
select tests.act_as('p361_k');
select is((select count(*)::int from public.organization_members where org_id = (select id from gym)), 3, 'R3 a gym coach reads everyone in it');
select tests.act_as('p361_m');
select is((select name from public.organizations), 'Iron Gym', 'R4 a member reads their gym');
select is((select count(*)::int from public.organization_members), 1, 'R5 ... but only their own membership');
select tests.act_as('p361_s');
select is((select count(*)::int from public.organizations), 0, 'R6 a stranger reads no gym');
select is((select count(*)::int from public.organization_members), 0, 'R7 ... and no memberships');
select throws_ok($$ select * from public.gym_creators $$, '42501', null, 'R8 nobody reads the permissions');
select throws_ok($$ select * from public.organization_actions $$, '42501', null, 'R9 nobody reads the owner log through the API');

-- Writing only through RPCs, even for the owner
select tests.act_as('p361_o');
select throws_ok($$ update public.organizations set name = 'Renamed' $$, '42501', null, 'W1 the owner cannot edit the gym directly');
select throws_ok($$ insert into public.organization_members (org_id, user_id, role) values ((select id from gym), tests.uid('p361_s'), 'coach') $$,
  '42501', null, 'W2 ... nor add people directly');
select tests.act_as('p361_m');
select throws_ok($$ update public.organization_members set role = 'owner' $$, '42501', null, 'W3 a member cannot promote themselves');

-- Helpers the later stories build on
select tests.act_as('p361_o');
select is((private.is_org_owner((select id from gym)), private.is_org_staff((select id from gym)))::text, '(t,t)', 'H1 the owner is owner and staff');
select is(private.is_org_staff_of_member(tests.uid('p361_m'), (select id from gym)), true, 'H2 ... and staff of the member');
select tests.act_as('p361_k');
select is((private.is_org_owner((select id from gym)), private.is_org_staff((select id from gym)))::text, '(f,t)', 'H3 a coach is staff, not owner');
select is(private.is_org_staff_of_member(tests.uid('p361_m'), (select id from gym)), true, 'H4 ... and staff of the member');
select is(private.is_org_staff_of_member(tests.uid('p361_o'), (select id from gym)), false, 'H5 the owner is not a member to coach');
select tests.act_as('p361_m');
select is((private.is_org_member((select id from gym)), private.is_org_staff((select id from gym)))::text, '(t,f)', 'H6 a member is a member, not staff');
select tests.act_as('p361_s');
select is((private.is_org_member((select id from gym)), private.is_org_staff_of_member(tests.uid('p361_m'), (select id from gym)))::text,
  '(f,f)', 'H7 a stranger is nothing');
select tests.act_as_postgres();
update public.organization_members set status = 'left', left_at = now() where user_id = tests.uid('p361_k');
select tests.act_as('p361_k');
select is(private.is_org_staff((select id from gym)), false, 'H8 a coach who left is no longer staff');
select is((select count(*)::int from public.organizations), 0, 'H9 ... and no longer reads the gym');

-- Admin view and taking the permission away
select tests.act_as('p361_ad');
select is((select (can_create, owned_org_name)::text from public.admin_get_gym_status(tests.uid('p361_o'))), '(t,"Iron Gym")',
  'A1 the admin sees the owned gym');
select is(public.admin_set_gym_creator(tests.uid('p361_o'), false), false, 'A2 the admin takes the permission away');
select is((select (can_create, owned_org_name)::text from public.admin_get_gym_status(tests.uid('p361_o'))), '(f,"Iron Gym")',
  'A3 ... the gym itself stays');
select tests.act_as('p361_o');
select throws_ok($$ select * from public.admin_get_gym_status(tests.uid('p361_o')) $$, '42501', 'Not allowed', 'A4 only the admin reads it');

select * from finish();
rollback;
