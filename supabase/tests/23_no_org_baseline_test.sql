-- Epic 36 regression baseline (P36.1): personal coaching with no gym anywhere. Written and green
-- BEFORE any organisation access rule exists, so every later Epic 36 story proves it changed
-- nothing for coaches and clients outside gyms. Do not edit to make a gym story pass: a failure
-- here means the story broke personal coaching.
-- Actors: coach T and co-coach T2 of client C; ex-client X of T (link ended yesterday);
-- coach S with no link to anyone; athlete A with no Trainer Mode.
begin;
\ir _helpers.psql

select plan(32);

select tests.create_user('b36_t', true);
select tests.create_user('b36_t2', true);
select tests.create_user('b36_s', true);
select tests.create_user('b36_c');
select tests.create_user('b36_x');
select tests.create_user('b36_a');
select tests.make_link('b36_t', 'b36_c');
select tests.make_link('b36_t2', 'b36_c');
select tests.make_link('b36_t', 'b36_x');

-- Data, written by its owners as the app writes it
select tests.act_as('b36_c');
insert into public.plans (name, user_id) values ('C own plan', tests.uid('b36_c'));
insert into public.workout_sessions (title, user_id, started_at, finished_at) values ('C workout', tests.uid('b36_c'), now() - interval '1 hour', now());
insert into public.exercises (name, muscle_groups, equipment, category) values ('B36 C Hold', '["core"]', 'bodyweight', 'strength');
select tests.act_as('b36_t');
insert into public.plans (name, user_id) values ('T plan for C', tests.uid('b36_c'));
insert into public.plans (name, user_id) values ('T plan for X', tests.uid('b36_x'));
insert into public.plans (name, user_id, is_template) values ('T template', tests.uid('b36_t'), true);
select tests.act_as('b36_t2');
insert into public.plans (name, user_id) values ('T2 plan for C', tests.uid('b36_c'));
select tests.act_as('b36_x');
insert into public.plans (name, user_id) values ('X own plan', tests.uid('b36_x'));
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('X before', tests.uid('b36_x'), now() - interval '3 days', now() - interval '3 days'),
  ('X after', tests.uid('b36_x'), now() - interval '1 hour', now());
-- X leaves T yesterday
select tests.act_as_postgres();
update public.trainer_clients set status = 'archived', ended_at = now() - interval '1 day'
 where trainer_id = tests.uid('b36_t') and client_id = tests.uid('b36_x');

-- Profiles
select tests.act_as('b36_t');
select is((select count(*)::int from public.profiles where id = tests.uid('b36_c')), 1, 'P1 a coach reads their client''s profile');
select tests.act_as('b36_c');
select is((select count(*)::int from public.profiles where id in (tests.uid('b36_t'), tests.uid('b36_t2'))), 2, 'P2 a client reads both coaches'' profiles');
select tests.act_as('b36_s');
select is((select count(*)::int from public.profiles where id = tests.uid('b36_c')), 0, 'P3 an unlinked coach cannot read the client''s profile');

-- Plans and routines
select tests.act_as('b36_t');
select is((select array_agg(name order by name)::text from public.plans where user_id = tests.uid('b36_c')),
  '{"C own plan","T plan for C"}', 'L1 a coach reads the client''s own plans and theirs, not a co-coach''s (P30.1)');
select isnt_empty($$ update public.plans set name = 'T plan for C v2' where name = 'T plan for C' returning id $$, 'L2 a coach edits their plan for the client');
select is_empty($$ update public.plans set name = 'Hijack' where name = 'C own plan' returning id $$, 'L3 a coach cannot edit the client''s own plan');
select lives_ok($$ insert into public.routines (name, user_id, plan_id) values ('T routine for C', tests.uid('b36_c'), tests.plan('T plan for C v2')) $$,
  'L4 a coach files a routine into their plan for the client');
select lives_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min) values (tests.routine('T routine for C'), tests.exercise(), 3, 8) $$,
  'L5 ... and adds exercises to it');
select is((select count(*)::int from public.plans where name = 'T template'), 1, 'L6 a coach reads their own template');
select tests.act_as('b36_c');
select is((select count(*)::int from public.plans where user_id = tests.uid('b36_c')), 3, 'L7 a client reads every plan in their account');
select is((select count(*)::int from public.plans where name = 'T template'), 0, 'L8 a client never sees a coach''s template');
select is((select count(*)::int from public.routine_exercises where routine_id = tests.routine('T routine for C')), 1, 'L9 a client reads the coach''s routine exercises');
select tests.act_as('b36_s');
select is((select count(*)::int from public.plans where user_id = tests.uid('b36_c')), 0, 'L10 an unlinked coach reads no plans of the client');
select throws_ok($$ insert into public.plans (name, user_id) values ('S plan', tests.uid('b36_c')) $$, '42501', null, 'L11 ... and cannot write one');

-- Templates
select tests.act_as('b36_t');
select lives_ok($$ select public.clone_plan_to_client(tests.plan('T template'), tests.uid('b36_c')) $$, 'T1 a coach assigns a template to a client');
select tests.act_as_postgres();
select is((select (created_by = tests.uid('b36_t') and not is_template)::text from public.plans
            where user_id = tests.uid('b36_c') and name = 'T template'), 'true', 'T2 the copy is the client''s, credited to the coach');
select tests.act_as('b36_s');
select throws_ok($$ select public.clone_plan_to_client(tests.plan('T template', 'b36_t'), tests.uid('b36_c')) $$, null, null,
  'T3 an unlinked coach cannot assign to the client');

-- Workouts and feedback
select tests.act_as('b36_t');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('b36_c')), 1, 'W1 a coach reads the client''s workouts');
select lives_ok($$ select public.review_client_session(tests.session('C workout'), 'Nice work', true) $$, 'W2 ... and leaves feedback');
select is((select array_agg(title order by title)::text from public.workout_sessions where user_id = tests.uid('b36_x')), '{"X before"}',
  'W3 after the link ended, only workouts from before the end date stay readable (P18.4)');
select throws_ok($$ select public.review_client_session(tests.session('X before'), 'Late', true) $$, 'P0002', 'Workout not found',
  'W4 ... read-only: no feedback on an ex-client');
select tests.act_as('b36_c');
select is((select (trainer_feedback, reviewed_by = tests.uid('b36_t'))::text from public.workout_sessions where title = 'C workout'),
  '("Nice work",t)', 'W5 the client reads the feedback and who left it');
select tests.act_as('b36_s');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('b36_c')), 0, 'W6 an unlinked coach reads no workouts');
select throws_ok($$ select public.review_client_session(tests.session('C workout'), 'Hi', true) $$, 'P0002', 'Workout not found',
  'W7 ... and cannot leave feedback');

-- Ex-client
select tests.act_as('b36_t');
select is((select count(*)::int from public.plans where name = 'X own plan'), 0, 'X1 an ex-client''s own plans are hidden');
select is((select count(*)::int from public.plans where name = 'T plan for X'), 1, 'X2 the coach still sees the plan they wrote for the ex-client');

-- Invites, roster, stats, custom exercises
select tests.act_as('b36_a');
select throws_ok($$ select public.create_trainer_invite(null) $$, '42501', 'Trainer Mode is not enabled', 'I1 an athlete cannot invite');
select tests.act_as('b36_t');
select lives_ok($$ select public.create_trainer_invite(null) $$, 'I2 a coach creates an invite link');
select is((select array_agg(client_id)::text from public.get_trainer_client_stats()), '{' || tests.uid('b36_c') || '}',
  'I3 client stats cover active clients only');
select is((select count(*)::int from public.exercises where name = 'B36 C Hold'), 1, 'E1 a coach sees an active client''s custom exercise');
select tests.act_as('b36_s');
select is((select count(*)::int from public.exercises where name = 'B36 C Hold'), 0, 'E2 an unlinked coach does not');
select tests.act_as('b36_c');
select is((select count(*)::int from public.trainer_clients where client_id = tests.uid('b36_c') and status = 'active'), 2,
  'R1 a client sees both active links');

select * from finish();
rollback;
