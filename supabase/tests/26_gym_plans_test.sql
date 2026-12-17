-- P36.4a: gym plans and routines. The gym's staff share a current member's gym plans (read, write,
-- edit, file into each other's plans); only the owner deletes; the member reads but can't edit;
-- after leaving, staff keep read-only access. Personal coaching is untouched (and see 23_).
-- Actors: owner O; coaches K and K2; members M, M2 and X (X leaves); S, a stranger coach;
-- T, M's personal coach (not in the gym); P, an athlete outside the gym.
begin;
\ir _helpers.psql

select plan(34);

select tests.create_user('p364_ad');
select tests.create_user('p364_o');
select tests.create_user('p364_k', true);
select tests.create_user('p364_k2', true);
select tests.create_user('p364_m');
select tests.create_user('p364_m2');
select tests.create_user('p364_x');
select tests.create_user('p364_s', true);
select tests.create_user('p364_t', true);
select tests.create_user('p364_p');
insert into public.app_admins (user_id) values (tests.uid('p364_ad'));
select tests.act_as('p364_ad');
select public.admin_create_organization('Plans Gym', 'p364_o@test.local');
select public.admin_create_organization('Other Gym', null);
select tests.act_as_postgres();
create temp table gym as select id from public.organizations where created_by = tests.uid('p364_ad') and name = 'Plans Gym';
create temp table other as select id from public.organizations where created_by = tests.uid('p364_ad') and name = 'Other Gym';
grant select on gym, other to authenticated;
insert into public.organization_members (org_id, user_id, role)
select (select id from gym), tests.uid(l), r from (values ('p364_k', 'coach'), ('p364_k2', 'coach'), ('p364_m', 'member'), ('p364_m2', 'member'), ('p364_x', 'member')) v(l, r);
insert into public.organization_members (org_id, user_id, role) values ((select id from other), tests.uid('p364_p'), 'member');
select tests.make_link('p364_t', 'p364_m');
-- Custom exercises: K's, M's, S's
select tests.act_as('p364_k');
insert into public.exercises (name, muscle_groups, equipment, category) values ('P364 K Press', '["chest"]', 'barbell', 'strength');
select tests.act_as('p364_m');
insert into public.exercises (name, muscle_groups, equipment, category) values ('P364 M Hold', '["core"]', 'bodyweight', 'strength');
select tests.act_as('p364_s');
insert into public.exercises (name, muscle_groups, equipment, category) values ('P364 S Curl', '["arms"]', 'dumbbell', 'strength');

-- Writing: the shared pool
select tests.act_as('p364_k');
select lives_ok($$ insert into public.plans (name, user_id, org_id) values ('Gym block', tests.uid('p364_m'), (select id from gym)) $$, 'W1 a gym coach writes a gym plan for a member');
select is((select created_by from public.plans where name = 'Gym block'), tests.uid('p364_k'), 'W2 ... credited to that coach');
select lives_ok($$ insert into public.routines (name, user_id, org_id, plan_id) values ('Gym day A', tests.uid('p364_m'), (select id from gym), tests.plan('Gym block')) $$,
  'W3 ... and files a routine into it');
select lives_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min) values (tests.routine('Gym day A'), tests.exercise(), 3, 8) $$,
  'W4 ... with a catalog exercise');
select lives_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min, order_index) values (tests.routine('Gym day A'), tests.custom_exercise('P364 K Press'), 3, 5, 1) $$,
  'W5 ... and their own custom exercise');
select tests.act_as('p364_k2');
select isnt_empty($$ update public.plans set name = 'Gym block v2' where name = 'Gym block' returning id $$, 'W6 another gym coach edits it (shared pool)');
select lives_ok($$ insert into public.routines (name, user_id, org_id, plan_id) values ('Gym day B', tests.uid('p364_m'), (select id from gym), tests.plan('Gym block v2')) $$,
  'W7 ... and files their own routine into a plan another coach wrote');
select lives_ok($$ delete from public.routine_exercises where routine_id = tests.routine('Gym day A') $$, 'W8 ... clears a routine another coach wrote');
select lives_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min) values (tests.routine('Gym day A'), tests.custom_exercise('P364 K Press'), 4, 5) $$,
  'W9 ... and saves it again with that coach''s custom exercise');
select lives_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min, order_index) values (tests.routine('Gym day A'), tests.custom_exercise('P364 M Hold'), 3, 30, 1) $$,
  'W10 ... or the member''s own custom exercise');
select throws_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min, order_index) values (tests.routine('Gym day A'), tests.custom_exercise('P364 S Curl'), 3, 10, 2) $$,
  '42501', 'Exercise not found', 'W11 ... but never an outsider''s custom exercise');
select is((select created_by from public.plans where name = 'Gym block v2'), tests.uid('p364_k'), 'W12 editing keeps the original author''s credit');

-- Deleting is the owner's
select tests.act_as('p364_k');
select is_empty($$ delete from public.routines where name = 'Gym day B' returning id $$, 'D1 a gym coach cannot delete a gym routine');
select tests.act_as('p364_o');
select isnt_empty($$ delete from public.routines where name = 'Gym day B' returning id $$, 'D2 the owner can');

-- Refused writes
select tests.act_as('p364_s');
select throws_ok($$ insert into public.plans (name, user_id, org_id) values ('Stranger', tests.uid('p364_m'), (select id from gym)) $$, '42501', null,
  'R1 a stranger cannot write a gym plan');
select tests.act_as('p364_m');
select throws_ok($$ insert into public.plans (name, user_id, org_id) values ('Self-tagged', tests.uid('p364_m'), (select id from gym)) $$, '42501',
  'Only the gym''s staff can write gym plans', 'R2 a member cannot mark their own plan as a gym plan');
select tests.act_as('p364_k');
select throws_ok($$ insert into public.plans (name, user_id, org_id) values ('Outsider', tests.uid('p364_p'), (select id from gym)) $$, '42501', null,
  'R3 nor for someone outside the gym');
select throws_ok($$ insert into public.plans (name, user_id, org_id) values ('Wrong gym', tests.uid('p364_p'), (select id from other)) $$, '42501', null,
  'R4 nor in a gym they don''t coach in');
select throws_ok($$ update public.plans set org_id = null where name = 'Gym block v2' $$, '42501', 'org_id cannot be changed', 'R5 a gym plan stays a gym plan');
select throws_ok($$ insert into public.plans (name, user_id, org_id, is_template) values ('Tpl', tests.uid('p364_m'), (select id from gym), true) $$, '22023', null,
  'R6 no gym templates yet (P36.5)');
select throws_ok($$ insert into public.routines (name, user_id, plan_id) values ('Personal in gym plan', tests.uid('p364_m'), tests.plan('Gym block v2')) $$, '42501',
  'plan must belong to the routine owner and author', 'R7 a personal routine never goes into a gym plan');

-- Reading
select tests.act_as('p364_m');
select is((select count(*)::int from public.plans where org_id = (select id from gym)), 1, 'V1 the member reads their gym plan');
select is((select count(*)::int from public.exercises where name = 'P364 K Press'), 1, 'V2 ... and the coach''s custom exercise in it');
select is_empty($$ update public.plans set name = 'Mine now' where name = 'Gym block v2' returning id $$, 'V3 ... but cannot edit it');
select is_empty($$ delete from public.plans where name = 'Gym block v2' returning id $$, 'V4 ... nor delete it');
select tests.act_as('p364_m2');
select is((select count(*)::int from public.plans where name = 'Gym block v2'), 0, 'V5 another member never sees it');
select tests.act_as('p364_s');
select is((select count(*)::int from public.routines where user_id = tests.uid('p364_m')), 0, 'V6 a stranger sees none');
select tests.act_as('p364_t');
select is((select count(*)::int from public.plans where name = 'Gym block v2'), 0, 'V7 the member''s personal coach never sees gym plans');
select is((select count(*)::int from public.routine_exercises where routine_id = tests.routine('Gym day A', 'p364_m')), 0, 'V8 ... nor their exercises');

-- Leaving
select tests.act_as('p364_k');
insert into public.plans (name, user_id, org_id) values ('X block', tests.uid('p364_x'), (select id from gym));
select tests.act_as_postgres();
update public.organization_members set status = 'left', left_at = now() where user_id = tests.uid('p364_x');
select tests.act_as('p364_k');
select is((select count(*)::int from public.plans where name = 'X block'), 1, 'L1 staff still read an ex-member''s gym plan');
select is_empty($$ update public.plans set name = 'X v2' where name = 'X block' returning id $$, 'L2 ... read-only');
select throws_ok($$ insert into public.plans (name, user_id, org_id) values ('X again', tests.uid('p364_x'), (select id from gym)) $$, '42501', null,
  'L3 ... and no new gym plans for them');
select tests.act_as('p364_x');
select is((select count(*)::int from public.plans where name = 'X block'), 1, 'L4 the ex-member keeps their gym plan');
select tests.act_as_postgres();
update public.organization_members set status = 'left', left_at = now() where user_id = tests.uid('p364_k2');
select tests.act_as('p364_k2');
select is((select count(*)::int from public.plans where org_id = (select id from gym)), 0, 'L5 a coach who left sees no gym plans');

select * from finish();
rollback;
