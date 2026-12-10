-- P24.5: edit_finished_session (one-transaction edit of a finished workout) and edited_at.
-- Actors: client C with active coach T, stranger S (who has a workout of their own).
begin;
\ir _helpers.psql

select plan(19);

select col_is_null('public', 'workout_sessions', 'edited_at', 'edited_at is optional');

select tests.create_user('p245_c');
select tests.create_user('p245_t', true);
select tests.create_user('p245_s');
select tests.make_link('p245_t', 'p245_c');

select tests.act_as('p245_c');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('P245 Done', tests.uid('p245_c'), now() - interval '2 hours', now() - interval '1 hour'),
  ('P245 Open', tests.uid('p245_c'), now() - interval '10 minutes', null);
insert into public.session_exercises (id, session_id, exercise_id, order_index) values
  ('a0000000-0000-4000-8000-000000000001', tests.session('P245 Done'), tests.exercise(1), 0),
  ('a0000000-0000-4000-8000-000000000002', tests.session('P245 Done'), tests.exercise(2), 1),
  ('a0000000-0000-4000-8000-000000000003', tests.session('P245 Open'), tests.exercise(1), 0);
insert into public.session_sets (id, session_exercise_id, set_number, weight_kg, reps, is_completed) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 1, 100, 5, true),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 2, 100, 5, true),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 3, 100, 5, true),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000002', 1, 20, 12, true),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000003', 1, 50, 8, false);

select tests.act_as('p245_s');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('P245 Other', tests.uid('p245_s'), now() - interval '2 hours', now() - interval '1 hour');
insert into public.session_exercises (id, session_id, exercise_id, order_index) values
  ('a0000000-0000-4000-8000-000000000009', tests.session('P245 Other'), tests.exercise(1), 0);
insert into public.session_sets (id, session_exercise_id, set_number, weight_kg, reps, is_completed) values
  ('b0000000-0000-4000-8000-000000000009', 'a0000000-0000-4000-8000-000000000009', 1, 60, 10, true);

-- The athlete edits: fixes set 1, drops set 2, adds a new one, notes the exercise, rates it
select tests.act_as('p245_c');
select lives_ok($$ select public.edit_finished_session(tests.session('P245 Done'), '  P245 Done  ', 4::smallint, ' Knee ok ',
  '[{"id": "a0000000-0000-4000-8000-000000000001", "notes": " Belt on ", "sets": [
     {"id": "b0000000-0000-4000-8000-000000000001", "weight_kg": 102.5, "reps": 4, "rpe": 9, "set_type": "failure", "is_completed": true},
     {"id": "b0000000-0000-4000-8000-000000000003", "weight_kg": 100, "reps": 5, "rpe": null, "set_type": "normal", "is_completed": false},
     {"id": "b0000000-0000-4000-8000-0000000000aa", "weight_kg": 80, "reps": 8, "rpe": null, "set_type": "drop", "is_completed": true}]}]'::jsonb) $$,
  'the owner edits a finished workout');

select results_eq(
  $$ select title, feeling, feeling_note, edited_at is not null from public.workout_sessions where id = tests.session('P245 Done') $$,
  $$ values ('P245 Done'::text, 4::smallint, 'Knee ok'::text, true) $$,
  'title, rating and note are saved (trimmed) and edited_at is stamped');
select results_eq(
  $$ select id::text, set_number, weight_kg, reps, rpe, set_type, is_completed from public.session_sets
      where session_exercise_id = 'a0000000-0000-4000-8000-000000000001' order by set_number $$,
  $$ values ('b0000000-0000-4000-8000-000000000001'::text, 1, 102.5::numeric, 4, 9.0::numeric(3,1), 'failure'::text, true),
            ('b0000000-0000-4000-8000-000000000003', 2, 100, 5, null, 'normal', false),
            ('b0000000-0000-4000-8000-0000000000aa', 3, 80, 8, null, 'drop', true) $$,
  'sets are changed, the missing one removed, the new one added, and renumbered in order');
select is((select notes from public.session_exercises where id = 'a0000000-0000-4000-8000-000000000001'), 'Belt on', 'the exercise note is saved');
select results_eq(
  $$ select weight_kg, reps from public.session_sets where session_exercise_id = 'a0000000-0000-4000-8000-000000000002' $$,
  $$ values (20::numeric, 12) $$,
  'an exercise that is not listed is left alone');

-- Any bad value refuses the whole edit: nothing changes
select throws_ok($$ select public.edit_finished_session(tests.session('P245 Done'), 'Changed', null, null,
  '[{"id": "a0000000-0000-4000-8000-000000000001", "sets": [
     {"id": "b0000000-0000-4000-8000-000000000001", "weight_kg": 1, "reps": 1, "rpe": 11, "is_completed": true}]}]'::jsonb) $$,
  '23514', null, 'an RPE above 10 is refused');
select throws_ok($$ select public.edit_finished_session(tests.session('P245 Done'), 'Changed', null, null,
  '[{"id": "a0000000-0000-4000-8000-000000000001", "sets": [
     {"id": "b0000000-0000-4000-8000-000000000001", "weight_kg": -5, "reps": 1, "is_completed": true}]}]'::jsonb) $$,
  '22023', null, 'a negative weight is refused');
select throws_ok($$ select public.edit_finished_session(tests.session('P245 Done'), 'Changed', null, null,
  '[{"id": "a0000000-0000-4000-8000-000000000001", "sets": []}]'::jsonb) $$,
  '22023', null, 'an exercise with no sets is refused');
select throws_ok($$ select public.edit_finished_session(tests.session('P245 Done'), '   ', null, null, '[]'::jsonb) $$,
  '22023', null, 'a blank title is refused');
select results_eq(
  $$ select title, (select count(*)::int from public.session_sets where session_exercise_id = 'a0000000-0000-4000-8000-000000000001')
       from public.workout_sessions where id = tests.session('P245 Done') $$,
  $$ values ('P245 Done'::text, 3) $$,
  'after the refused edits the workout is exactly as it was');

-- Someone else's exercise or set can't be pulled in
select throws_ok($$ select public.edit_finished_session(tests.session('P245 Done'), 'X', null, null,
  '[{"id": "a0000000-0000-4000-8000-000000000009", "sets": [{"id": "b0000000-0000-4000-8000-000000000009", "weight_kg": 1, "reps": 1}]}]'::jsonb) $$,
  '22023', null, 'an exercise from another workout is refused');
select throws_ok($$ select public.edit_finished_session(tests.session('P245 Done'), 'X', null, null,
  '[{"id": "a0000000-0000-4000-8000-000000000001", "sets": [{"id": "b0000000-0000-4000-8000-000000000009", "weight_kg": 1, "reps": 1}]}]'::jsonb) $$,
  '23505', null, 'a set id from another workout is refused');

select throws_ok($$ select public.edit_finished_session(tests.session('P245 Open'), 'X', null, null, '[]'::jsonb) $$,
  '22023', null, 'a workout still in progress cannot be edited');

-- edited_at only comes from the edit
select throws_ok($$ update public.workout_sessions set edited_at = null where id = tests.session('P245 Done') $$,
  '42501', null, 'edited_at cannot be written directly');
-- An older app's re-sync upsert leaves edited_at alone
insert into public.workout_sessions (id, title, user_id, started_at, finished_at)
select id, title, user_id, started_at, finished_at from public.workout_sessions where id = tests.session('P245 Done')
on conflict (id) do update set title = excluded.title;
select is((select edited_at is not null from public.workout_sessions where id = tests.session('P245 Done')), true,
  'an upsert without edited_at keeps it');

-- Coaches read the marker but never edit
select tests.act_as('p245_t');
select is((select edited_at is not null from public.workout_sessions where id = tests.session('P245 Done')), true, 'the coach sees it was edited');
select throws_ok($$ select public.edit_finished_session(tests.session('P245 Done'), 'Coach', null, null, '[]'::jsonb) $$,
  'P0002', null, 'a coach cannot edit the client''s workout');

select tests.act_as('p245_s');
select throws_ok($$ select public.edit_finished_session(tests.session('P245 Done'), 'Stranger', null, null, '[]'::jsonb) $$,
  'P0002', null, 'a stranger cannot edit it either');

select * from finish();
rollback;
