-- P27.3: timed sets. routine_exercises.target_seconds, session_sets.duration_seconds, the
-- clone-to-client RPCs copying the target, the edit RPC carrying (and, for older apps, keeping)
-- the seconds, and client stats leaving timed sets out of volume.
-- Actors: trainer T with active client C.
begin;
\ir _helpers.psql

select plan(16);

select col_is_null('public', 'routine_exercises', 'target_seconds', 'target_seconds is optional');
select col_type_is('public', 'routine_exercises', 'target_seconds', 'integer', 'target_seconds is an integer');
select col_is_null('public', 'session_sets', 'duration_seconds', 'duration_seconds is optional');
select col_type_is('public', 'session_sets', 'duration_seconds', 'integer', 'duration_seconds is an integer');

select tests.create_user('p273_t', true);
select tests.create_user('p273_c');
select tests.make_link('p273_t', 'p273_c');

-- T builds a template: a 30 s plank (reps_min 1 is the placeholder) after a reps exercise
select tests.act_as('p273_t');
insert into public.plans (name, user_id, is_template) values ('P273 Tpl plan', tests.uid('p273_t'), true);
insert into public.routines (name, user_id, plan_id, is_template) values ('P273 Core', tests.uid('p273_t'), tests.plan('P273 Tpl plan', 'p273_t'), true);
insert into public.routines (name, user_id, is_template) values ('P273 Loose', tests.uid('p273_t'), true);
insert into public.routine_exercises (routine_id, exercise_id, order_index, sets, reps_min, target_seconds) values
  (tests.routine('P273 Core', 'p273_t'), tests.exercise(1), 0, 3, 8, null),
  (tests.routine('P273 Core', 'p273_t'), tests.exercise(2), 1, 3, 1, 30),
  (tests.routine('P273 Loose', 'p273_t'), tests.exercise(3), 0, 2, 1, 45);

select throws_ok(
  $$ insert into public.routine_exercises (routine_id, exercise_id, order_index, sets, reps_min, target_seconds)
     values (tests.routine('P273 Core', 'p273_t'), tests.exercise(4), 2, 3, 1, 0) $$,
  '23514', null, 'a target of 0 seconds is refused');
select throws_ok(
  $$ insert into public.routine_exercises (routine_id, exercise_id, order_index, sets, reps_min, target_seconds)
     values (tests.routine('P273 Core', 'p273_t'), tests.exercise(4), 2, 3, 1, 86401) $$,
  '23514', null, 'a target over a day is refused');

-- Cloning the plan and the loose routine carries the targets
create temp table p273_plan_copy as select public.clone_plan_to_client(tests.plan('P273 Tpl plan', 'p273_t'), tests.uid('p273_c')) as id;
grant select on p273_plan_copy to authenticated;
select results_eq(
  $$ select re.order_index, re.reps_min, re.target_seconds from public.routines r join public.routine_exercises re on re.routine_id = r.id
      where r.plan_id = (select id from p273_plan_copy) order by re.order_index $$,
  $$ values (0, 8, null::integer), (1, 1, 30) $$,
  'clone_plan_to_client copies target_seconds');
create temp table p273_routine_copy as select public.clone_routine_to_client(tests.routine('P273 Loose', 'p273_t'), tests.uid('p273_c')) as id;
grant select on p273_routine_copy to authenticated;
select is(
  (select re.target_seconds from public.routine_exercises re where re.routine_id = (select id from p273_routine_copy)),
  45, 'clone_routine_to_client copies target_seconds');

-- C logs a workout: bench 100 × 5, a 40 s weighted plank (reps 0), and a warm-up plank
select tests.act_as('p273_c');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('P273 Today', tests.uid('p273_c'), now() - interval '1 hour', now() - interval '20 minutes');
insert into public.session_exercises (id, session_id, exercise_id, order_index) values
  ('c2730000-0000-4000-8000-000000000001', tests.session('P273 Today'), tests.exercise(1), 0),
  ('c2730000-0000-4000-8000-000000000002', tests.session('P273 Today'), tests.exercise(2), 1);
insert into public.session_sets (id, session_exercise_id, set_number, weight_kg, reps, is_completed, duration_seconds, set_type) values
  ('d2730000-0000-4000-8000-000000000001', 'c2730000-0000-4000-8000-000000000001', 1, 100, 5, true, null, 'normal'),
  ('d2730000-0000-4000-8000-000000000002', 'c2730000-0000-4000-8000-000000000002', 1, 10, 0, true, 40, 'normal'),
  ('d2730000-0000-4000-8000-000000000003', 'c2730000-0000-4000-8000-000000000002', 2, 0, 0, true, 20, 'warmup');

select throws_ok(
  $$ update public.session_sets set duration_seconds = -1 where id = 'd2730000-0000-4000-8000-000000000002' $$,
  '23514', null, 'negative seconds are refused');

-- An older app re-syncs the plank without the column: the upsert keeps the seconds
insert into public.session_sets (id, session_exercise_id, set_number, weight_kg, reps, is_completed)
values ('d2730000-0000-4000-8000-000000000002', 'c2730000-0000-4000-8000-000000000002', 1, 10, 0, true)
on conflict (id) do update set weight_kg = excluded.weight_kg, reps = excluded.reps, is_completed = excluded.is_completed;
select is((select duration_seconds from public.session_sets where id = 'd2730000-0000-4000-8000-000000000002'), 40,
  'a re-sync that leaves duration_seconds out keeps it');

-- The coach reads the seconds, and weekly volume only counts the bench (a timed set adds no volume
-- even with weight on it, and a sloppy client sending reps for one doesn't change that)
update public.session_sets set reps = 3 where id = 'd2730000-0000-4000-8000-000000000002';
select tests.act_as('p273_t');
select results_eq(
  $$ select ss.set_number, ss.duration_seconds from public.session_sets ss
      where ss.session_exercise_id = 'c2730000-0000-4000-8000-000000000002' order by ss.set_number $$,
  $$ values (1, 40), (2, 20) $$,
  'the coach reads the seconds of each timed set');
select is((select volume_last_7_days from public.get_trainer_client_stats() where client_id = tests.uid('p273_c')), 500::numeric,
  'weekly volume leaves timed sets out');

-- Editing: the new app changes the seconds and adds a timed set
select tests.act_as('p273_c');
select lives_ok($$ select public.edit_finished_session(tests.session('P273 Today'), 'P273 Today', null, null,
  '[{"id": "c2730000-0000-4000-8000-000000000002", "notes": null, "sets": [
     {"id": "d2730000-0000-4000-8000-000000000002", "weight_kg": 10, "reps": 0, "rpe": null, "set_type": "normal", "is_completed": true, "duration_seconds": 45},
     {"id": "d2730000-0000-4000-8000-000000000003", "weight_kg": 0, "reps": 0, "rpe": null, "set_type": "warmup", "is_completed": true, "duration_seconds": 20},
     {"id": "d2730000-0000-4000-8000-0000000000aa", "weight_kg": 0, "reps": 0, "rpe": null, "set_type": "normal", "is_completed": true, "duration_seconds": 30}]}]'::jsonb) $$,
  'the athlete edits the seconds of a finished workout');
select results_eq(
  $$ select set_number, duration_seconds from public.session_sets
      where session_exercise_id = 'c2730000-0000-4000-8000-000000000002' order by set_number $$,
  $$ values (1, 45), (2, 20), (3, 30) $$,
  'changed and added sets get their seconds');

-- An app from before P27.3 edits it without the key: the seconds stay
select lives_ok($$ select public.edit_finished_session(tests.session('P273 Today'), 'P273 Today', null, null,
  '[{"id": "c2730000-0000-4000-8000-000000000002", "notes": "old app", "sets": [
     {"id": "d2730000-0000-4000-8000-000000000002", "weight_kg": 12, "reps": 0, "rpe": null, "set_type": "normal", "is_completed": true},
     {"id": "d2730000-0000-4000-8000-000000000003", "weight_kg": 0, "reps": 0, "rpe": null, "set_type": "warmup", "is_completed": true},
     {"id": "d2730000-0000-4000-8000-0000000000aa", "weight_kg": 0, "reps": 0, "rpe": null, "set_type": "normal", "is_completed": true}]}]'::jsonb) $$,
  'an older app can still edit a timed workout');
select results_eq(
  $$ select set_number, weight_kg, duration_seconds from public.session_sets
      where session_exercise_id = 'c2730000-0000-4000-8000-000000000002' order by set_number $$,
  $$ values (1, 12::numeric, 45), (2, 0::numeric, 20), (3, 0::numeric, 30) $$,
  'an edit that leaves duration_seconds out keeps the stored seconds');

select * from finish();
rollback;
