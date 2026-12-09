-- P24.3: session_exercises.notes, the athlete's own note per exercise.
-- Actors: client C with active coach T, ex-coach X (unlinked after the workout), stranger S.
begin;
\ir _helpers.psql

select plan(9);

select col_is_null('public', 'session_exercises', 'notes', 'the athlete note is optional');

select tests.create_user('p243_c');
select tests.create_user('p243_t', true);
select tests.create_user('p243_x', true);
select tests.create_user('p243_s');
select tests.make_link('p243_t', 'p243_c');
select tests.make_link('p243_x', 'p243_c');

select tests.act_as('p243_c');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('P243 Session', tests.uid('p243_c'), now() - interval '2 hours', now() - interval '1 hour');
insert into public.session_exercises (session_id, exercise_id, order_index, notes) values
  (tests.session('P243 Session'), tests.exercise(1), 0, 'Seat on 4');
-- An older app never sends notes
insert into public.session_exercises (session_id, exercise_id, order_index) values (tests.session('P243 Session'), tests.exercise(2), 1);
select results_eq(
  $$ select order_index, notes from public.session_exercises where session_id = tests.session('P243 Session') order by order_index $$,
  $$ values (0, 'Seat on 4'::text), (1, null::text) $$,
  'the athlete saves a note on an exercise; one without a note stays null');

select throws_ok(
  $$ update public.session_exercises set notes = repeat('x', 2001) where session_id = tests.session('P243 Session') and order_index = 1 $$,
  '23514', null, 'a note longer than 2000 characters is refused');
select lives_ok(
  $$ update public.session_exercises set notes = repeat('x', 2000) where session_id = tests.session('P243 Session') and order_index = 1 $$,
  'a 2000-character note is accepted');

-- A re-sync upsert that leaves notes out (older app) keeps the stored note
insert into public.session_exercises (id, session_id, exercise_id, order_index)
select id, session_id, exercise_id, order_index from public.session_exercises
 where session_id = tests.session('P243 Session') and order_index = 0
on conflict (id) do update set order_index = excluded.order_index;
select is((select notes from public.session_exercises where session_id = tests.session('P243 Session') and order_index = 0),
  'Seat on 4', 'an upsert without notes keeps the stored note');

-- The ex-coach is unlinked after the workout (ADR 15 keeps it visible to them)
select public.archive_trainer_link(tests.link('p243_x', 'p243_c'));

-- Coaches read it, but can't write it
select tests.act_as('p243_t');
select is((select notes from public.session_exercises where session_id = tests.session('P243 Session') and order_index = 0),
  'Seat on 4', 'the active coach reads the athlete note');
update public.session_exercises set notes = 'Coach rewrite' where session_id = tests.session('P243 Session') and order_index = 0;
select tests.act_as('p243_c');
select is((select notes from public.session_exercises where session_id = tests.session('P243 Session') and order_index = 0),
  'Seat on 4', 'a coach cannot change the athlete note (writes are owner-only)');

select tests.act_as('p243_x');
select is((select notes from public.session_exercises where session_id = tests.session('P243 Session') and order_index = 0),
  'Seat on 4', 'an ex-coach still reads notes on workouts from before the unlink');

select tests.act_as('p243_s');
select is((select count(*)::int from public.session_exercises where session_id = tests.session('P243 Session')), 0, 'a stranger reads nothing');

select * from finish();
rollback;
