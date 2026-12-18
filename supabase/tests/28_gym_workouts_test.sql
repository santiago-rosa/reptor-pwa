-- P36.6: a gym's staff read its members' workouts (and their exercises and sets) and leave
-- feedback; after a member leaves, only workouts from before the leave date stay readable, and no
-- new feedback. Members, outsiders and coaches who left read nothing.
-- Actors: owner O; coaches K and K2 (K2 leaves); members M, M2 and X (X leaves yesterday);
-- S, a stranger coach; T, M's personal coach (not in the gym).
begin;
\ir _helpers.psql

select plan(24);

select tests.create_user('p366_ad');
select tests.create_user('p366_o');
select tests.create_user('p366_k', true);
select tests.create_user('p366_k2', true);
select tests.create_user('p366_m');
select tests.create_user('p366_m2');
select tests.create_user('p366_x');
select tests.create_user('p366_s', true);
select tests.create_user('p366_t', true);
insert into public.app_admins (user_id) values (tests.uid('p366_ad'));
select tests.act_as('p366_ad');
select public.admin_create_organization('Workout Gym', 'p366_o@test.local');
select tests.act_as_postgres();
create temp table gym as select id from public.organizations where created_by = tests.uid('p366_ad');
grant select on gym to authenticated;
insert into public.organization_members (org_id, user_id, role)
select (select id from gym), tests.uid(l), r from (values ('p366_k', 'coach'), ('p366_k2', 'coach'), ('p366_m', 'member'), ('p366_m2', 'member'), ('p366_x', 'member')) v(l, r);
select tests.make_link('p366_t', 'p366_m');

-- Workouts, logged by their owners
select tests.act_as('p366_m');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values ('M finished', tests.uid('p366_m'), now() - interval '2 hours', now() - interval '1 hour');
insert into public.workout_sessions (title, user_id, started_at) values ('M in progress', tests.uid('p366_m'), now());
insert into public.session_exercises (session_id, exercise_id, order_index) values (tests.session('M finished'), tests.exercise(), 0);
insert into public.session_sets (session_exercise_id, set_number, weight_kg, reps, is_completed)
select se.id, 1, 60, 8, true from public.session_exercises se where se.session_id = tests.session('M finished');
select tests.act_as('p366_x');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('X before', tests.uid('p366_x'), now() - interval '3 days', now() - interval '3 days'),
  ('X after', tests.uid('p366_x'), now() - interval '1 hour', now());
select tests.act_as_postgres();
update public.organization_members set status = 'left', left_at = now() - interval '1 day' where user_id = tests.uid('p366_x');

-- Reading
select tests.act_as('p366_k');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p366_m')), 2, 'R1 a gym coach reads a member''s workouts');
select is((select count(*)::int from public.session_exercises where session_id = tests.session('M finished')), 1, 'R2 ... their exercises');
select is((select count(*)::int from public.session_sets ss join public.session_exercises se on se.id = ss.session_exercise_id where se.session_id = tests.session('M finished')), 1,
  'R3 ... and their sets');
select tests.act_as('p366_o');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p366_m')), 2, 'R4 the owner reads them too');
select tests.act_as('p366_k');
select is((select array_agg(title)::text from public.workout_sessions where user_id = tests.uid('p366_x')), '{"X before"}',
  'R5 after a member leaves, only workouts from before the leave date stay readable');
select tests.act_as('p366_m2');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p366_m')), 0, 'R6 a member never reads another member''s workouts');
select tests.act_as('p366_s');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p366_m')), 0, 'R7 nor does a stranger');
select tests.act_as('p366_t');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p366_m')), 2, 'R8 the member''s personal coach still reads them (unchanged)');

-- Writing stays the member's
select tests.act_as('p366_k');
select is_empty($$ update public.workout_sessions set title = 'Hijack' where user_id = tests.uid('p366_m') returning id $$, 'W1 a gym coach cannot edit a member''s workout');
select is_empty($$ delete from public.workout_sessions where user_id = tests.uid('p366_m') returning id $$, 'W2 ... nor delete it');
select is_empty($$ update public.workout_sessions set trainer_feedback = 'sneaky' where title = 'M finished' returning id $$,
  'W3 ... nor write feedback directly (only through the review)');

-- Feedback
select lives_ok($$ select public.review_client_session(tests.session('M finished'), 'Great depth', true) $$, 'F1 a gym coach leaves feedback');
select tests.act_as('p366_m');
select is((select (trainer_feedback, reviewed_by = tests.uid('p366_k'), reviewed_at is not null)::text from public.workout_sessions where title = 'M finished'),
  '("Great depth",t,t)', 'F2 the member reads it, and who wrote it');
select tests.act_as('p366_o');
select is((select (public.review_client_session(tests.session('M finished'), 'Owner note', true)).trainer_feedback), 'Owner note', 'F3 the owner can too (one feedback per workout)');
select tests.act_as('p366_k');
select throws_ok($$ select public.review_client_session(tests.session('M in progress'), 'Too early', true) $$, '22023', 'Only finished workouts can be reviewed',
  'F4 only finished workouts');
select throws_ok($$ select public.review_client_session(tests.session('X before'), 'Late', true) $$, 'P0002', 'Workout not found',
  'F5 an ex-member is read-only: no feedback');
select tests.act_as('p366_s');
select throws_ok($$ select public.review_client_session(tests.session('M finished'), 'Hi', true) $$, 'P0002', 'Workout not found', 'F6 a stranger cannot');
select tests.act_as('p366_m2');
select throws_ok($$ select public.review_client_session(tests.session('M finished'), 'Hi', true) $$, 'P0002', 'Workout not found', 'F7 nor another member');
select tests.act_as('p366_t');
select lives_ok($$ select public.review_client_session(tests.session('M finished'), 'From your coach', true) $$,
  'F8 the personal coach still reviews (unchanged)');

-- A coach who left
select tests.act_as_postgres();
update public.organization_members set status = 'left', left_at = now() where user_id = tests.uid('p366_k2');
select tests.act_as('p366_k2');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p366_m')), 0, 'L1 a coach who left reads no member workouts');
select throws_ok($$ select public.review_client_session(tests.session('M finished'), 'Bye', true) $$, 'P0002', 'Workout not found', 'L2 ... nor reviews');

-- A member who comes back reads normally again
select tests.act_as_postgres();
update public.organization_members set status = 'active', left_at = null where user_id = tests.uid('p366_x');
select tests.act_as('p366_k');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p366_x')), 2, 'B1 a returning member''s workouts are readable again');
select lives_ok($$ select public.review_client_session(tests.session('X after'), 'Welcome back', true) $$, 'B2 ... and reviewable');
select tests.act_as('p366_x');
select is((select trainer_feedback from public.workout_sessions where title = 'X after'), 'Welcome back', 'B3 the member reads it');

select * from finish();
rollback;
