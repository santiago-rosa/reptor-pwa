-- P24.2a: superset_group on routine_exercises and session_exercises, and the clone-to-client
-- RPCs carrying it. Actors: trainer T with active client C.
begin;
\ir _helpers.psql

select plan(11);

select col_is_null('public', 'routine_exercises', 'superset_group', 'routine superset_group is optional');
select col_is_null('public', 'session_exercises', 'superset_group', 'session superset_group is optional');
select col_type_is('public', 'routine_exercises', 'superset_group', 'smallint', 'routine superset_group is a smallint');

select tests.create_user('p242_t', true);
select tests.create_user('p242_c');
select tests.make_link('p242_t', 'p242_c');

-- T builds a template: bench + row as superset 1, then a standalone curl
select tests.act_as('p242_t');
insert into public.plans (name, user_id, is_template) values ('P242 Tpl plan', tests.uid('p242_t'), true);
insert into public.routines (name, user_id, plan_id, is_template) values ('P242 Upper', tests.uid('p242_t'), tests.plan('P242 Tpl plan', 'p242_t'), true);
insert into public.routine_exercises (routine_id, exercise_id, order_index, sets, reps_min, superset_group) values
  (tests.routine('P242 Upper', 'p242_t'), tests.exercise(1), 0, 3, 8, 1),
  (tests.routine('P242 Upper', 'p242_t'), tests.exercise(2), 1, 3, 8, 1),
  (tests.routine('P242 Upper', 'p242_t'), tests.exercise(3), 2, 3, 12, null);

select throws_ok(
  $$ insert into public.routine_exercises (routine_id, exercise_id, order_index, sets, reps_min, superset_group)
     values (tests.routine('P242 Upper', 'p242_t'), tests.exercise(4), 3, 3, 8, 0) $$,
  '23514', null, 'a routine superset group must be 1..100 (0 refused)');
select throws_ok(
  $$ insert into public.routine_exercises (routine_id, exercise_id, order_index, sets, reps_min, superset_group)
     values (tests.routine('P242 Upper', 'p242_t'), tests.exercise(4), 3, 3, 8, 101) $$,
  '23514', null, 'a routine superset group must be 1..100 (101 refused)');

-- Clone the template plan and the loose routine: the grouping comes along
create temp table p242_plan_copy as select public.clone_plan_to_client(tests.plan('P242 Tpl plan', 'p242_t'), tests.uid('p242_c')) as id;
grant select on p242_plan_copy to authenticated;
select results_eq(
  $$ select re.order_index, re.superset_group from public.routines r join public.routine_exercises re on re.routine_id = r.id
      where r.plan_id = (select id from p242_plan_copy) order by re.order_index $$,
  $$ values (0, 1::smallint), (1, 1::smallint), (2, null::smallint) $$,
  'clone_plan_to_client copies each exercise''s superset group');

create temp table p242_routine_copy as select public.clone_routine_to_client(tests.routine('P242 Upper', 'p242_t'), tests.uid('p242_c')) as id;
grant select on p242_routine_copy to authenticated;
select results_eq(
  $$ select re.order_index, re.superset_group from public.routine_exercises re
      where re.routine_id = (select id from p242_routine_copy) order by re.order_index $$,
  $$ values (0, 1::smallint), (1, 1::smallint), (2, null::smallint) $$,
  'clone_routine_to_client copies each exercise''s superset group');

-- C logs a workout with the superset
select tests.act_as('p242_c');
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('P242 Session', tests.uid('p242_c'), now() - interval '1 hour', now());
insert into public.session_exercises (session_id, exercise_id, order_index, superset_group) values
  (tests.session('P242 Session'), tests.exercise(1), 0, 1),
  (tests.session('P242 Session'), tests.exercise(2), 1, 1);
-- An older app never sends the column
insert into public.session_exercises (session_id, exercise_id, order_index) values (tests.session('P242 Session'), tests.exercise(3), 2);
select results_eq(
  $$ select order_index, superset_group from public.session_exercises where session_id = tests.session('P242 Session') order by order_index $$,
  $$ values (0, 1::smallint), (1, 1::smallint), (2, null::smallint) $$,
  'the owner saves a workout''s grouping; an exercise without one is standalone');

select throws_ok(
  $$ update public.session_exercises set superset_group = 0 where session_id = tests.session('P242 Session') and order_index = 2 $$,
  '23514', null, 'a session superset group must be 1..100');

-- A re-sync upsert that leaves superset_group out keeps the stored group
insert into public.session_exercises (id, session_id, exercise_id, order_index)
select id, session_id, exercise_id, order_index from public.session_exercises
 where session_id = tests.session('P242 Session') and order_index = 0
on conflict (id) do update set order_index = excluded.order_index;
select is((select superset_group from public.session_exercises where session_id = tests.session('P242 Session') and order_index = 0),
  1::smallint, 'an upsert without superset_group keeps the stored group');

-- The coach reads the grouping
select tests.act_as('p242_t');
select is((select count(*)::int from public.session_exercises where session_id = tests.session('P242 Session') and superset_group = 1),
  2, 'the coach sees the client''s superset');

select * from finish();
rollback;
