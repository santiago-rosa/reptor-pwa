-- P17.1 / P19.3: get_trainer_client_stats(): last workout, 7-day workouts and volume, plans.
-- A workout is a finished session dated by its start; volume = Σ weight × reps of completed sets.
-- Actors: trainer T with active clients C1 and C2 and archived client A; co-coach O (also coaches C1).
begin;
\ir _helpers.psql

select plan(13);

select tests.create_user('p193_t', true);
select tests.create_user('p193_o', true);
select tests.create_user('p193_c1');
select tests.create_user('p193_c2', true); -- a client who is also a trainer (has a template)
select tests.create_user('p193_a');
select tests.make_link('p193_t', 'p193_c1');
select tests.make_link('p193_t', 'p193_c2');
select tests.make_link('p193_t', 'p193_a', 'archived');
select tests.make_link('p193_o', 'p193_c1');

-- C1: a recent finished workout (2 completed sets + 1 skipped), an old one, and one still open
select tests.act_as('p193_c1');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('Recent', tests.uid('p193_c1'), now() - interval '1 day', now() - interval '1 day' + interval '1 hour'),
  ('Old',    tests.uid('p193_c1'), now() - interval '10 days', now() - interval '10 days' + interval '1 hour'),
  ('Open',   tests.uid('p193_c1'), now() - interval '2 hours', null);
insert into public.session_exercises (session_id, exercise_id) values
  (tests.session('Recent'), tests.exercise(1)), (tests.session('Old'), tests.exercise(1)), (tests.session('Open'), tests.exercise(1));
insert into public.session_sets (session_exercise_id, weight_kg, reps, is_completed)
select se.id, v.w, v.r, v.done
  from public.session_exercises se
  join (values ('Recent', 100, 5, true), ('Recent', 80, 10, true), ('Recent', 200, 1, false),
               ('Old', 500, 10, true), ('Open', 300, 10, true)) as v(title, w, r, done)
    on se.session_id = tests.session(v.title);
insert into public.plans (name, user_id) values ('C1 own plan', tests.uid('p193_c1'));
select tests.act_as('p193_t');
insert into public.plans (name, user_id) values ('T plan for C1', tests.uid('p193_c1'));

-- C2 has a template of their own, which must not count as a plan
select tests.act_as('p193_c2');
insert into public.plans (name, user_id, is_template) values ('C2 template', tests.uid('p193_c2'), true);

-- The trainer's view
select tests.act_as('p193_t');
select is((select count(*)::int from public.get_trainer_client_stats()), 2, 'one row per active client (the archived client is left out)');
select is((select count(*)::int from public.get_trainer_client_stats() where client_id = tests.uid('p193_a')), 0, 'an archived client has no stats row');
select is((select last_workout_at from public.get_trainer_client_stats() where client_id = tests.uid('p193_c1')), now() - interval '1 day',
  'last workout = start of the latest finished session (the open one is ignored)');
select is((select workouts_last_7_days from public.get_trainer_client_stats() where client_id = tests.uid('p193_c1')), 1,
  'only finished sessions started in the last 7 days count');
select is((select volume_last_7_days from public.get_trainer_client_stats() where client_id = tests.uid('p193_c1')), 1300::numeric,
  'weekly volume = completed sets only, recent finished sessions only (100×5 + 80×10)');
select is((select plans_count from public.get_trainer_client_stats() where client_id = tests.uid('p193_c1')), 2, 'the client''s own and coach plans count');
select results_eq(
  $$ select last_workout_at, workouts_last_7_days, volume_last_7_days, plans_count
       from public.get_trainer_client_stats() where client_id = tests.uid('p193_c2') $$,
  $$ values (null::timestamptz, 0, 0::numeric, 0) $$,
  'a client with no workouts: no last workout, zeros, and their templates are not plans');

-- A co-coach sees the same numbers for the shared client
select tests.act_as('p193_o');
select is((select volume_last_7_days from public.get_trainer_client_stats() where client_id = tests.uid('p193_c1')), 1300::numeric, 'a co-coach sees the same weekly volume');
select is((select count(*)::int from public.get_trainer_client_stats()), 1, 'a trainer only gets their own clients');

-- After an unlink the row disappears
select tests.act_as('p193_c1');
select public.archive_trainer_link(tests.link('p193_o', 'p193_c1'));
select tests.act_as('p193_o');
select is((select count(*)::int from public.get_trainer_client_stats()), 0, 'an unlinked client drops out of the stats');

-- Others
select tests.act_as('p193_c1');
select is((select count(*)::int from public.get_trainer_client_stats()), 0, 'a non-coach gets no rows');
select tests.act_as_anon();
select throws_ok($$ select * from public.get_trainer_client_stats() $$, '42501', null, 'anon cannot call it');

-- Grants stay narrow after the drop/create
select tests.act_as_postgres();
select ok(
  not has_function_privilege('anon', 'public.get_trainer_client_stats()', 'execute')
  and has_function_privilege('authenticated', 'public.get_trainer_client_stats()', 'execute'),
  'execute is granted to authenticated only (not anon)');

select * from finish();
rollback;
