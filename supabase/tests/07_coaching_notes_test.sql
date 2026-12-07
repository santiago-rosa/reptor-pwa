-- P20.1: coaching notes on routines and routine exercises.
-- The coach writes cues on a client's routine, the client reads them but can't change them,
-- template notes survive clone_routine_to_client / clone_plan_to_client, and notes are capped.
-- Actors: coach K, client C, stranger S.
begin;
\ir _helpers.psql

select plan(11);

select tests.create_user('p201_k', true);
select tests.create_user('p201_c');
select tests.create_user('p201_s');
select tests.make_link('p201_k', 'p201_c');

-- The coach writes cues on a routine for the client
select tests.act_as('p201_k');
select lives_ok(
  $$ insert into public.routines (name, user_id, notes) values ('K day', tests.uid('p201_c'), 'Rest 2 min between sets') $$,
  'N1 the coach adds a routine note for the client');
select lives_ok(
  $$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min, notes)
     values (tests.routine('K day'), tests.exercise(1), 3, 8, 'Pause 2 s at the bottom') $$,
  'N2 the coach adds an exercise cue');
select lives_ok(
  $$ update public.routine_exercises set notes = 'Pause 3 s at the bottom' where routine_id = tests.routine('K day') $$,
  'N3 the coach edits the cue');

-- The client sees the cues but can't change the coach's routine
select tests.act_as('p201_c');
select results_eq(
  $$ select r.notes, re.notes from public.routines r join public.routine_exercises re on re.routine_id = r.id
      where r.id = tests.routine('K day') $$,
  $$ values ('Rest 2 min between sets', 'Pause 3 s at the bottom') $$,
  'N4 the client reads the routine note and the exercise cue');
select is_empty(
  $$ update public.routines set notes = 'mine' where id = tests.routine('K day') returning id $$,
  'N5 the client cannot change the coach''s routine note');
select is_empty(
  $$ update public.routine_exercises set notes = 'mine' where routine_id = tests.routine('K day') returning id $$,
  'N6 the client cannot change the coach''s exercise cue');

-- A stranger sees nothing
select tests.act_as('p201_s');
select is_empty($$ select notes from public.routines where id = tests.routine('K day') $$, 'N7 a stranger cannot read the notes');

-- Template notes travel with the copies
select tests.act_as('p201_k');
insert into public.plans (name, user_id, is_template) values ('Tpl plan', tests.uid('p201_k'), true);
insert into public.routines (name, user_id, plan_id, is_template, notes)
values ('Tpl day', tests.uid('p201_k'), tests.plan('Tpl plan', 'p201_k'), true, 'Warm up first');
insert into public.routine_exercises (routine_id, exercise_id, order_index, sets, reps_min, notes)
values (tests.routine('Tpl day', 'p201_k'), tests.exercise(1), 0, 3, 8, 'Elbows tucked'),
       (tests.routine('Tpl day', 'p201_k'), tests.exercise(2), 1, 3, 8, null);

create temp table plan_copy as select public.clone_plan_to_client(tests.plan('Tpl plan', 'p201_k'), tests.uid('p201_c')) as id;
grant select on plan_copy to authenticated;
select results_eq(
  $$ select r.notes, re.notes from public.routines r join public.routine_exercises re on re.routine_id = r.id
      where r.plan_id = (select id from plan_copy) order by re.order_index $$,
  $$ values ('Warm up first', 'Elbows tucked'), ('Warm up first', null::text) $$,
  'N8 clone_plan_to_client copies routine notes and exercise cues');

create temp table routine_copy as select public.clone_routine_to_client(tests.routine('Tpl day', 'p201_k'), tests.uid('p201_c')) as id;
grant select on routine_copy to authenticated;
select results_eq(
  $$ select r.notes, re.notes from public.routines r join public.routine_exercises re on re.routine_id = r.id
      where r.id = (select id from routine_copy) order by re.order_index $$,
  $$ values ('Warm up first', 'Elbows tucked'), ('Warm up first', null::text) $$,
  'N9 clone_routine_to_client copies routine notes and exercise cues');

-- Notes are capped
select throws_ok(
  $$ update public.routines set notes = repeat('x', 2001) where id = tests.routine('K day') $$,
  '23514', null, 'N10 a routine note over 2000 characters is rejected');
select throws_ok(
  $$ update public.routine_exercises set notes = repeat('x', 2001) where routine_id = tests.routine('K day') $$,
  '23514', null, 'N11 an exercise cue over 2000 characters is rejected');

select * from finish();
rollback;
