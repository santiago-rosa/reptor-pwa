-- P29.4: deleting a logged workout. Only its owner can; the delete cascades to its exercises and
-- sets and takes the coach's review with it. A coach, another athlete and anon can't.
-- Actors: athlete A (coached by K), coach K, other athlete O.
begin;
\ir _helpers.psql

select plan(12);

select tests.create_user('p294_a');
select tests.create_user('p294_k', true);
select tests.create_user('p294_o');
select tests.make_link('p294_k', 'p294_a');

-- Two finished workouts with an exercise and a set each; the first reviewed by the coach
insert into public.workout_sessions (user_id, title, started_at, finished_at, trainer_feedback, reviewed_at, reviewed_by) values
  (tests.uid('p294_a'), 'P294 reviewed', now() - interval '2 days', now() - interval '2 days', 'Nice depth', now() - interval '1 day', tests.uid('p294_k')),
  (tests.uid('p294_a'), 'P294 keep', now() - interval '1 day', now() - interval '1 day', null, null, null);
insert into public.session_exercises (session_id, exercise_id, order_index)
  select s.id, tests.exercise(1), 0 from public.workout_sessions s where s.id in (tests.session('P294 reviewed'), tests.session('P294 keep'));
insert into public.session_sets (session_exercise_id, weight_kg, reps, set_number, is_completed)
  select se.id, 60, 8, 1, true from public.session_exercises se where se.session_id in (tests.session('P294 reviewed'), tests.session('P294 keep'));

create temp table ids on commit drop as
  select tests.session('P294 reviewed') as reviewed, tests.session('P294 keep') as keep;
grant select on ids to authenticated, anon;

-- Nobody but the owner
select tests.act_as('p294_k');
select is_empty($$ delete from public.workout_sessions where id = (select reviewed from ids) returning id $$,
  'D1 the coach cannot delete their client''s workout');
select is_empty($$ delete from public.session_sets where session_exercise_id in
  (select id from public.session_exercises where session_id = (select reviewed from ids)) returning id $$,
  'D2 ... nor its sets');
select tests.act_as('p294_o');
select is_empty($$ delete from public.workout_sessions where id = (select reviewed from ids) returning id $$,
  'D3 another athlete cannot delete it');
select tests.act_as_anon();
-- anon still has the default table grant (P28.1 notes), but no policy: it deletes nothing
select is_empty($$ delete from public.workout_sessions where id = (select reviewed from ids) returning id $$,
  'D4 anon deletes nothing');
select tests.act_as_postgres();
select is((select count(*)::int from public.workout_sessions where id = (select reviewed from ids)), 1, 'D5 still there after those attempts');

-- The owner deletes it
select tests.act_as('p294_a');
select isnt_empty($$ delete from public.workout_sessions where id = (select reviewed from ids) returning id $$,
  'O1 the athlete deletes their own reviewed workout');
select tests.act_as_postgres();
select is((select count(*)::int from public.session_exercises where session_id = (select reviewed from ids)), 0, 'O2 its exercises went with it');
select is((select count(*)::int from public.session_sets ss join public.session_exercises se on se.id = ss.session_exercise_id
  where se.session_id = (select reviewed from ids)), 0, 'O3 ... and its sets');
select is((select count(*)::int from public.session_sets where session_exercise_id not in (select id from public.session_exercises)), 0,
  'O4 no orphaned sets anywhere');
select is((select count(*)::int from public.workout_sessions where id = (select keep from ids)), 1, 'O5 the other workout is untouched');

-- Gone for the coach too, feedback included
select tests.act_as('p294_k');
select is((select count(*)::int from public.workout_sessions where id = (select reviewed from ids)), 0, 'C1 the coach no longer sees it');
select is((select count(*)::int from public.workout_sessions where id = (select keep from ids)), 1, 'C2 ... but still sees the other one');

select * from finish();
rollback;
