-- P18.2: template plans/routines and the clone-to-client RPCs (ADR 16, 17).
-- Actors: trainer T (also the client of head coach H), clients A1 and A2, archived client AR,
-- stranger S, other trainer O (also linked to A1).
begin;
\ir _helpers.psql

select plan(18);

select tests.create_user('p182_t', true);
select tests.create_user('p182_h', true);
select tests.create_user('p182_o', true);
select tests.create_user('p182_a1');
select tests.create_user('p182_a2');
select tests.create_user('p182_ar');
select tests.create_user('p182_s');
select tests.make_link('p182_t', 'p182_a1');
select tests.make_link('p182_t', 'p182_a2');
select tests.make_link('p182_t', 'p182_ar', 'archived');
select tests.make_link('p182_o', 'p182_a1');
select tests.make_link('p182_h', 'p182_t');

-- Authoring
select tests.act_as('p182_t');
select lives_ok($$ insert into public.plans (name, user_id, is_template) values ('Tpl plan', tests.uid('p182_t'), true) $$, 'a trainer creates a template plan');
insert into public.routines (name, user_id, plan_id, is_template) values ('Tpl day', tests.uid('p182_t'), tests.plan('Tpl plan', 'p182_t'), true);
insert into public.routine_exercises (routine_id, exercise_id, order_index, sets, reps_min, reps_max)
values (tests.routine('Tpl day', 'p182_t'), tests.exercise(1), 0, 3, 8, 10), (tests.routine('Tpl day', 'p182_t'), tests.exercise(2), 1, 2, 12, null);
insert into public.routines (name, user_id, is_template) values ('Tpl loose', tests.uid('p182_t'), true);
insert into public.plans (name, user_id) values ('T library plan', tests.uid('p182_t'));
insert into public.routines (name, user_id) values ('T library routine', tests.uid('p182_t'));

select throws_ok($$ insert into public.plans (name, user_id, is_template) values ('Tpl in client', tests.uid('p182_a1'), true) $$, '23514', null, 'a template cannot live in a client''s account');
select throws_ok($$ update public.plans set is_template = false where id = tests.plan('Tpl plan', 'p182_t') $$, '42501', 'is_template cannot be changed', 'the template flag is immutable');
select throws_ok($$ update public.routines set plan_id = tests.plan('Tpl plan', 'p182_t') where id = tests.routine('T library routine') $$, '42501', null, 'a library routine cannot be filed into a template plan');

-- Clone a plan: a deep copy with exact targets, coach-authored
create temp table copy1 as select public.clone_plan_to_client(tests.plan('Tpl plan', 'p182_t'), tests.uid('p182_a1')) as id;
grant select on copy1 to authenticated;
select results_eq(
  $$ select p.user_id, p.created_by, p.is_template from public.plans p where p.id = (select id from copy1) $$,
  $$ values (tests.uid('p182_a1'), tests.uid('p182_t'), false) $$, 'the plan copy is in the client''s account, coach-authored, not a template');
select results_eq(
  $$ select r.name, re.exercise_id, re.order_index, re.sets, re.reps_min, re.reps_max
       from public.routines r join public.routine_exercises re on re.routine_id = r.id
      where r.plan_id = (select id from copy1) order by re.order_index $$,
  $$ values ('Tpl day', tests.exercise(1), 0, 3, 8, 10), ('Tpl day', tests.exercise(2), 1, 2, 12, null::int) $$,
  'routines and exercises are copied with exact targets');

-- Editing the copy leaves the template alone
update public.routine_exercises set sets = 9
 where routine_id = (select id from public.routines where plan_id = (select id from copy1));
select results_eq(
  $$ select sets from public.routine_exercises where routine_id = tests.routine('Tpl day', 'p182_t') order by order_index $$,
  $$ values (3), (2) $$, 'editing the copy does not change the template');

-- A second copy is independent
create temp table copy2 as select public.clone_plan_to_client(tests.plan('Tpl plan', 'p182_t'), tests.uid('p182_a2')) as id;
grant select on copy2 to authenticated;
select results_eq(
  $$ select re.sets from public.routines r join public.routine_exercises re on re.routine_id = r.id
      where r.plan_id = (select id from copy2) order by re.order_index $$,
  $$ values (3), (2) $$, 'another client''s copy is independent');

-- A loose routine arrives loose
select is((select plan_id from public.routines where id = public.clone_routine_to_client(tests.routine('Tpl loose', 'p182_t'), tests.uid('p182_a2'))), null, 'a cloned loose routine has no plan');

-- Denials
select throws_ok($$ select public.clone_plan_to_client(tests.plan('Tpl plan', 'p182_t'), tests.uid('p182_ar')) $$, '42501', 'Not one of your active clients', 'cannot clone to an archived client');
select throws_ok($$ select public.clone_plan_to_client(tests.plan('Tpl plan', 'p182_t'), tests.uid('p182_s')) $$, '42501', 'Not one of your active clients', 'cannot clone to a non-client');
select throws_ok($$ select public.clone_plan_to_client(tests.plan('T library plan'), tests.uid('p182_a1')) $$, 'P0002', 'Template not found', 'cannot clone a library plan');
select tests.act_as('p182_o');
select throws_ok($$ select public.clone_plan_to_client(tests.plan('Tpl plan', 'p182_t'), tests.uid('p182_a1')) $$, 'P0002', 'Template not found', 'another trainer cannot clone someone else''s template');
select throws_ok($$ select public.clone_routine_to_client(tests.routine('Tpl loose', 'p182_t'), tests.uid('p182_a1')) $$, 'P0002', 'Template not found', 'nor their template routines');

-- Visibility: the client sees only their copy; the trainer's own coach never sees templates
select tests.act_as('p182_a1');
select results_eq($$ select name, is_template from public.plans $$, $$ values ('Tpl plan', false) $$, 'the client sees only their copy');
select tests.act_as('p182_h');
select is((select count(*)::int from public.plans where user_id = tests.uid('p182_t') and is_template), 0, 'the trainer''s own coach cannot see template plans');
select is((select count(*)::int from public.routine_exercises where routine_id = tests.routine('Tpl day', 'p182_t')), 0, 'nor template routine exercises');
select results_eq($$ select name from public.plans where user_id = tests.uid('p182_t') $$, $$ values ('T library plan') $$, 'but still sees the trainer''s library plans');

select * from finish();
rollback;
