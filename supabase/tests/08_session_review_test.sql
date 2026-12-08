-- P20.2: a coach reviews a client's finished workout through review_client_session, and nobody
-- can write the review fields any other way. Everything else on a session stays owner-only.
-- Actors: coach K, archived coach X, client C, stranger S.
begin;
\ir _helpers.psql

select plan(20);

select tests.create_user('p202_k', true);
select tests.create_user('p202_x', true);
select tests.create_user('p202_c');
select tests.create_user('p202_s');
select tests.make_link('p202_k', 'p202_c');

select tests.act_as('p202_c');
insert into public.workout_sessions (title, user_id, started_at, finished_at)
values ('Done', tests.uid('p202_c'), now() - interval '2 hours', now() - interval '1 hour'),
       ('Still going', tests.uid('p202_c'), now() - interval '10 minutes', null);
-- X coached C until now: X still reads 'Done' (logged before the unlink) but may not review it
select tests.act_as_postgres();
select tests.make_link('p202_x', 'p202_c', 'archived');

-- The coach reviews
select tests.act_as('p202_k');
select lives_ok(
  $$ select public.review_client_session(tests.session('Done'), '  Great depth on squats  ', true) $$,
  'R1 an active coach leaves feedback and marks the workout reviewed');
select results_eq(
  $$ select trainer_feedback, reviewed_by, reviewed_at is not null from public.workout_sessions where id = tests.session('Done') $$,
  $$ values ('Great depth on squats', tests.uid('p202_k'), true) $$,
  'R2 the feedback is trimmed and attributed to the coach');

create temp table first_review as select reviewed_at from public.workout_sessions where id = tests.session('Done');
grant select on first_review to authenticated;
select public.review_client_session(tests.session('Done'), 'Great depth. Brace harder.', true);
select is(
  (select reviewed_at from public.workout_sessions where id = tests.session('Done')), (select reviewed_at from first_review),
  'R3 editing the feedback keeps the first review time');

select public.review_client_session(tests.session('Done'), 'Great depth. Brace harder.', false);
select results_eq(
  $$ select trainer_feedback, reviewed_at from public.workout_sessions where id = tests.session('Done') $$,
  $$ values ('Great depth. Brace harder.', null::timestamptz) $$,
  'R4 unmarking keeps the feedback');

select public.review_client_session(tests.session('Done'), '   ', false);
select results_eq(
  $$ select trainer_feedback, reviewed_at, reviewed_by from public.workout_sessions where id = tests.session('Done') $$,
  $$ values (null::text, null::timestamptz, null::uuid) $$,
  'R5 a blank, unreviewed review clears everything');

select throws_ok(
  $$ select public.review_client_session(tests.session('Still going'), 'Too early', true) $$,
  '22023', 'Only finished workouts can be reviewed', 'R6 an unfinished workout cannot be reviewed');
select throws_ok(
  $$ select public.review_client_session(tests.session('Done'), repeat('x', 2001), true) $$,
  '23514', null, 'R7 feedback over 2000 characters is rejected');
select is_empty(
  $$ update public.workout_sessions set trainer_feedback = 'direct' where id = tests.session('Done') returning id $$,
  'R8 the coach cannot write a client session directly (RLS stays owner-only)');
select is_empty(
  $$ update public.workout_sessions set title = 'Renamed by coach' where id = tests.session('Done') returning id $$,
  'R9 the coach still cannot edit anything else on the session');

-- Others are refused, with the same answer as a missing workout
select tests.act_as('p202_x');
select is((select count(*)::int from public.workout_sessions where id = tests.session('Done')), 1, 'R10 the archived coach still reads the old workout');
select throws_ok(
  $$ select public.review_client_session(tests.session('Done'), 'Late feedback', true) $$,
  'P0002', 'Workout not found', 'R11 an archived coach cannot review it');
select tests.act_as('p202_s');
select throws_ok(
  $$ select public.review_client_session(tests.session('Done'), 'Hi', true) $$,
  'P0002', 'Workout not found', 'R12 a stranger cannot review it');
select throws_ok(
  $$ select public.review_client_session(gen_random_uuid(), 'Hi', true) $$,
  'P0002', 'Workout not found', 'R13 a missing workout gives the same answer');

-- The client reads the review but cannot write it
select tests.act_as('p202_k');
select public.review_client_session(tests.session('Done'), 'Solid session', true);
select tests.act_as('p202_c');
select results_eq(
  $$ select trainer_feedback, reviewed_by from public.workout_sessions where id = tests.session('Done') $$,
  $$ values ('Solid session', tests.uid('p202_k')) $$,
  'R14 the client reads the feedback and who wrote it');
select throws_ok(
  $$ update public.workout_sessions set trainer_feedback = 'Forged praise' where id = tests.session('Done') $$,
  '42501', null, 'R15 the client cannot change the feedback');
select throws_ok(
  $$ update public.workout_sessions set reviewed_at = null where id = tests.session('Done') $$,
  '42501', null, 'R16 the client cannot unmark the review');
select throws_ok(
  $$ insert into public.workout_sessions (title, user_id, started_at, finished_at, reviewed_at)
     values ('Self-reviewed', tests.uid('p202_c'), now(), now(), now()) $$,
  '42501', null, 'R17 the client cannot create a pre-reviewed workout');
select throws_ok(
  $$ select public.review_client_session(tests.session('Done'), 'I did great', true) $$,
  'P0002', 'Workout not found', 'R18 the client cannot review their own workout');

-- The owner's normal writes still work and leave the review alone (incl. an offline re-sync upsert)
insert into public.workout_sessions (id, title, user_id, started_at, finished_at)
values (tests.session('Done'), 'Done (synced again)', tests.uid('p202_c'), now() - interval '2 hours', now() - interval '1 hour')
on conflict (id) do update set title = excluded.title, finished_at = excluded.finished_at;
select results_eq(
  $$ select title, trainer_feedback from public.workout_sessions where id = tests.session('Done (synced again)') $$,
  $$ values ('Done (synced again)', 'Solid session') $$,
  'R19 an owner upsert (offline re-sync) keeps the coach''s review');

select tests.act_as_anon();
select throws_ok(
  $$ select public.review_client_session(gen_random_uuid(), 'x', true) $$,
  '42501', null, 'R20 anonymous callers cannot run the review');

select * from finish();
rollback;
