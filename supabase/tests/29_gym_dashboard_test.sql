-- P36.7a: the gym dashboard. Staff read each current member's training counts; the owner renames
-- the gym and reads the action log, with names only for people who are or were in the gym.
-- Actors: admin AD; owner O; coach K, K2 (K2 leaves); members M, M2 (no workouts), X (leaves);
-- S, a stranger coach; T, M's personal coach (not in the gym). A second gym G2 owned by O2.
begin;
\ir _helpers.psql

select plan(29);

select tests.create_user('p367_ad');
select tests.create_user('p367_o');
select tests.create_user('p367_o2');
select tests.create_user('p367_k', true);
select tests.create_user('p367_k2', true);
select tests.create_user('p367_m');
select tests.create_user('p367_m2');
select tests.create_user('p367_x');
select tests.create_user('p367_s', true);
select tests.create_user('p367_t', true);
insert into public.app_admins (user_id) values (tests.uid('p367_ad'));
select tests.act_as('p367_ad');
select public.admin_create_organization('Dash Gym', 'p367_o@test.local');
select public.admin_create_organization('Other Gym', 'p367_o2@test.local');
select tests.act_as_postgres();
create temp table gym as select id from public.organizations where created_by = tests.uid('p367_ad') and name = 'Dash Gym';
create temp table gym2 as select id from public.organizations where created_by = tests.uid('p367_ad') and name = 'Other Gym';
grant select on gym, gym2 to authenticated;
insert into public.organization_members (org_id, user_id, role)
select (select id from gym), tests.uid(l), r from (values ('p367_k', 'coach'), ('p367_k2', 'coach'), ('p367_m', 'member'), ('p367_m2', 'member'), ('p367_x', 'member')) v(l, r);
select tests.make_link('p367_t', 'p367_m');

-- M: two finished this week, one 20 days ago, one 40 days ago, one in progress (not counted)
select tests.act_as('p367_m');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('M today', tests.uid('p367_m'), now() - interval '2 hours', now() - interval '1 hour'),
  ('M 3d', tests.uid('p367_m'), now() - interval '3 days', now() - interval '3 days'),
  ('M 20d', tests.uid('p367_m'), now() - interval '20 days', now() - interval '20 days'),
  ('M 40d', tests.uid('p367_m'), now() - interval '40 days', now() - interval '40 days');
insert into public.workout_sessions (title, user_id, started_at) values ('M live', tests.uid('p367_m'), now());
select tests.act_as('p367_x');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values ('X 1d', tests.uid('p367_x'), now() - interval '1 day', now() - interval '1 day');
select tests.act_as_postgres();
update public.organization_members set status = 'left', left_at = now() where user_id in (tests.uid('p367_x'), tests.uid('p367_k2'));

-- Member activity
select tests.act_as('p367_k');
select is((select (workouts_7d, workouts_30d, last_workout_at > now() - interval '3 hours')::text
             from public.get_organization_member_activity((select id from gym)) where user_id = tests.uid('p367_m')),
  '(2,3,t)', 'A1 a coach reads a member''s counts: finished workouts only, by start time');
select is((select (workouts_7d, workouts_30d, last_workout_at is null)::text
             from public.get_organization_member_activity((select id from gym)) where user_id = tests.uid('p367_m2')),
  '(0,0,t)', 'A2 a member with no workouts has no last workout');
select is((select count(*)::int from public.get_organization_member_activity((select id from gym))), 2,
  'A3 only current members (no staff, no one who left)');
select is((select count(*)::int from public.get_organization_member_activity((select id from gym)) where joined_at is null), 0, 'A4 each with a join date');
select tests.act_as('p367_o');
select is((select count(*)::int from public.get_organization_member_activity((select id from gym))), 2, 'A5 the owner reads them too');
select tests.act_as('p367_m');
select throws_ok($$ select * from public.get_organization_member_activity((select id from gym)) $$, '42501', 'Only the gym staff can do this',
  'A6 a member cannot');
select tests.act_as('p367_k2');
select throws_ok($$ select * from public.get_organization_member_activity((select id from gym)) $$, '42501', null, 'A7 nor a coach who left');
select tests.act_as('p367_s');
select throws_ok($$ select * from public.get_organization_member_activity((select id from gym)) $$, '42501', null, 'A8 nor a stranger');
select tests.act_as('p367_o2');
select throws_ok($$ select * from public.get_organization_member_activity((select id from gym)) $$, '42501', null, 'A9 nor another gym''s owner');
select tests.act_as('p367_t');
select throws_ok($$ select * from public.get_organization_member_activity((select id from gym)) $$, '42501', null,
  'A10 nor the member''s personal coach');
select tests.act_as_anon();
select throws_ok($$ select * from public.get_organization_member_activity((select id from gym)) $$, '42501', null, 'A11 nor anon');

-- Renaming
select tests.act_as('p367_k');
select throws_ok($$ select public.rename_organization((select id from gym), 'Coach Gym') $$, '42501', 'Only the gym owner can do this', 'N1 a coach cannot rename');
select tests.act_as('p367_m');
select throws_ok($$ select public.rename_organization((select id from gym), 'Member Gym') $$, '42501', null, 'N2 nor a member');
select tests.act_as('p367_o2');
select throws_ok($$ select public.rename_organization((select id from gym), 'Mine') $$, '42501', null, 'N3 nor another gym''s owner');
select tests.act_as('p367_o');
select throws_ok($$ select public.rename_organization((select id from gym), '   ') $$, '22023', 'Gym name is required', 'N4 the name is required');
select throws_ok($$ select public.rename_organization((select id from gym), repeat('a', 81)) $$, '22023', 'Gym name is too long', 'N5 at most 80 characters');
select is((public.rename_organization((select id from gym), '  Dash Gym Centro  ')).name, 'Dash Gym Centro', 'N6 the owner renames, trimmed');
select tests.act_as('p367_m');
select is((select name from public.organizations where id = (select id from gym)), 'Dash Gym Centro', 'N7 members see the new name');
select throws_ok($$ update public.organizations set name = 'Direct' $$, '42501', null, 'N8 nobody writes the table directly');

-- Invite links now record their role
select tests.act_as('p367_o');
create temp table link as select * from public.create_organization_invite((select id from gym), 'member');
select public.revoke_organization_invite((select id from link));

-- The action log
select tests.act_as('p367_o');
select is((select array_agg(action || ':' || coalesce(detail, '-') order by created_at desc, id desc)::text
             from public.list_organization_actions((select id from gym)) where action in ('create_invite', 'revoke_invite', 'rename')),
  '{revoke_invite:member,create_invite:member,"rename:Dash Gym Centro"}', 'G1 the owner reads the log, newest first, with details');
select is((select actor_name from public.list_organization_actions((select id from gym)) where action = 'rename'),
  (select coalesce(nullif(btrim(full_name), ''), email) from public.profiles where id = tests.uid('p367_o')), 'G2 with who did it');
select is((select (actor_name is null)::text from public.list_organization_actions((select id from gym)) where action = 'create_gym'), 'true',
  'G3 the app admin, never in the gym, has no name in the log');
select is((select target_name from public.list_organization_actions((select id from gym)) where action = 'set_owner'),
  (select coalesce(nullif(btrim(full_name), ''), email) from public.profiles where id = tests.uid('p367_o')), 'G4 the new owner is named');
select is((select count(*)::int from public.list_organization_actions((select id from gym), 2)), 2, 'G5 the limit applies');
select throws_ok($$ select * from public.list_organization_actions((select id from gym2)) $$, '42501', null, 'G6 only for the owner''s own gym');
select tests.act_as('p367_k');
select throws_ok($$ select * from public.list_organization_actions((select id from gym)) $$, '42501', 'Only the gym owner can do this', 'G7 a coach cannot read the log');
select tests.act_as('p367_m');
select throws_ok($$ select * from public.list_organization_actions((select id from gym)) $$, '42501', null, 'G8 nor a member');
select throws_ok($$ select id from public.organization_actions $$, '42501', null, 'G9 the table itself stays unreadable');
select tests.act_as('p367_o2');
select throws_ok($$ select * from public.list_organization_actions((select id from gym)) $$, '42501', null, 'G10 nor another gym''s owner');

select * from finish();
rollback;
