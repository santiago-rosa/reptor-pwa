-- P24.1: session_sets.set_type (normal / warmup / failure / drop) and warm-ups left out of the
-- coach roster's weekly volume. Actors: trainer T coaching client C.
begin;
\ir _helpers.psql

select plan(10);

select col_not_null('public', 'session_sets', 'set_type', 'set_type is required');
select col_default_is('public', 'session_sets', 'set_type', 'normal', 'set_type defaults to normal');

select tests.create_user('p241_t', true);
select tests.create_user('p241_c');
select tests.make_link('p241_t', 'p241_c');

-- C logs a finished workout: a warm-up, a normal set, a failure set and a drop set, all completed
select tests.act_as('p241_c');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('P241 Today', tests.uid('p241_c'), now() - interval '2 hours', now() - interval '1 hour');
insert into public.session_exercises (session_id, exercise_id) values (tests.session('P241 Today'), tests.exercise(1));

-- An old client (cached PWA, queued offline workout) never sends set_type
insert into public.session_sets (session_exercise_id, set_number, weight_kg, reps, is_completed)
select se.id, 2, 100, 5, true from public.session_exercises se where se.session_id = tests.session('P241 Today');
select is((select set_type from public.session_sets where set_number = 2
            and session_exercise_id in (select id from public.session_exercises where session_id = tests.session('P241 Today'))),
  'normal', 'a set inserted without set_type is normal');

insert into public.session_sets (session_exercise_id, set_number, weight_kg, reps, is_completed, set_type)
select se.id, v.n, v.w, v.r, true, v.t
  from public.session_exercises se
  cross join (values (1, 60, 10, 'warmup'), (3, 100, 4, 'failure'), (4, 70, 8, 'drop')) as v(n, w, r, t)
 where se.session_id = tests.session('P241 Today');
select is((select count(*)::int from public.session_sets
            where session_exercise_id in (select id from public.session_exercises where session_id = tests.session('P241 Today'))),
  4, 'the owner logs warm-up, failure and drop sets');

select throws_ok(
  $$ insert into public.session_sets (session_exercise_id, weight_kg, reps, set_type)
     select se.id, 50, 5, 'cooldown' from public.session_exercises se where se.session_id = tests.session('P241 Today') $$,
  '23514', null, 'an unknown set type is rejected');

-- An upsert that leaves set_type out (an older app re-syncing) keeps the stored type
insert into public.session_sets (id, session_exercise_id, set_number, weight_kg, reps, is_completed)
select ss.id, ss.session_exercise_id, 1, 65, 10, true
  from public.session_sets ss join public.session_exercises se on se.id = ss.session_exercise_id
 where se.session_id = tests.session('P241 Today') and ss.set_number = 1
on conflict (id) do update set weight_kg = excluded.weight_kg;
select is((select set_type from public.session_sets where set_number = 1
            and session_exercise_id in (select id from public.session_exercises where session_id = tests.session('P241 Today'))),
  'warmup', 'an upsert without set_type keeps the stored type');

-- The owner can change a set's type
update public.session_sets set set_type = 'failure'
 where set_number = 2 and session_exercise_id in (select id from public.session_exercises where session_id = tests.session('P241 Today'));
select is((select set_type from public.session_sets where set_number = 2
            and session_exercise_id in (select id from public.session_exercises where session_id = tests.session('P241 Today'))),
  'failure', 'the owner changes a set''s type');

-- The coach sees the types and the volume without the warm-up: 100×5 + 100×4 + 70×8 = 1460
select tests.act_as('p241_t');
select results_eq(
  $$ select ss.set_number, ss.set_type from public.session_sets ss
       join public.session_exercises se on se.id = ss.session_exercise_id
      where se.session_id = tests.session('P241 Today') order by ss.set_number $$,
  $$ values (1, 'warmup'::text), (2, 'failure'::text), (3, 'failure'::text), (4, 'drop'::text) $$,
  'the coach reads each set''s type');
select is((select volume_last_7_days from public.get_trainer_client_stats() where client_id = tests.uid('p241_c')), 1460::numeric,
  'weekly volume leaves warm-ups out and counts failure and drop sets');

-- Grants survive the in-place replace
select tests.act_as_postgres();
select ok(
  not has_function_privilege('anon', 'public.get_trainer_client_stats()', 'execute')
  and has_function_privilege('authenticated', 'public.get_trainer_client_stats()', 'execute'),
  'execute is still granted to authenticated only');

select * from finish();
rollback;
