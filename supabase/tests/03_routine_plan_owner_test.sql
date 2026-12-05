-- P18.1: trainer CRUD on an active client, and the routine/plan same-owner trigger.
-- Actors: trainer T with clients C and D, archived trainer A, pending trainer P, unlinked trainer N.
begin;
\ir _helpers.psql

select plan(16);

select tests.create_user('p181_t', true);
select tests.create_user('p181_a', true);
select tests.create_user('p181_p', true);
select tests.create_user('p181_n', true);
select tests.create_user('p181_c');
select tests.create_user('p181_d');
select tests.make_link('p181_t', 'p181_c');
select tests.make_link('p181_t', 'p181_d');
select tests.make_link('p181_a', 'p181_c', 'archived');
insert into public.trainer_clients (trainer_id, invite_email) values (tests.uid('p181_p'), 'p181_c@test.local');

select tests.act_as('p181_d');
insert into public.plans (name, user_id) values ('D plan', tests.uid('p181_d'));

-- Active trainer: full CRUD on what they author in the client's account
select tests.act_as('p181_t');
select lives_ok($$ insert into public.plans (name, user_id) values ('T plan for C', tests.uid('p181_c')) $$, 'trainer creates a plan for an active client');
select is((select created_by from public.plans where name = 'T plan for C'), tests.uid('p181_t'), 'the plan is attributed to the trainer');
select lives_ok($$ insert into public.routines (name, user_id, plan_id) values ('T routine for C', tests.uid('p181_c'), tests.plan('T plan for C')) $$, 'trainer files a routine into that plan');
select lives_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min) values (tests.routine('T routine for C'), tests.exercise(), 4, 6) $$, 'trainer adds exercises to the routine');
select isnt_empty($$ update public.routines set name = 'T routine for C v2' where id = tests.routine('T routine for C') returning id $$, 'trainer renames their routine');
select lives_ok($$ insert into public.routines (name, user_id) values ('T loose for C', tests.uid('p181_c')) $$, 'a loose routine (no plan) is allowed');
select isnt_empty($$ delete from public.routines where name = 'T loose for C' returning id $$, 'trainer deletes their routine');

-- Same-owner trigger: the plan_id FK bypasses RLS, so the trigger has to block cross-owner filing
select throws_ok($$ insert into public.routines (name, user_id, plan_id) values ('Cross', tests.uid('p181_c'), tests.plan('D plan')) $$,
  '42501', 'plan must belong to the routine owner and author', 'a routine for C cannot go into D''s plan');
select throws_ok($$ update public.routines set plan_id = tests.plan('D plan') where id = tests.routine('T routine for C v2') $$,
  '42501', 'plan must belong to the routine owner and author', 'an existing routine cannot be moved into another user''s plan');
select tests.act_as('p181_c');
select throws_ok($$ insert into public.routines (name, user_id, plan_id) values ('Mine into D', tests.uid('p181_c'), tests.plan('D plan')) $$,
  '42501', 'plan must belong to the routine owner and author', 'a client cannot file into another user''s plan');

-- No write access without an active link, and a client can't write into a trainer's account
select throws_ok($$ insert into public.plans (name, user_id) values ('C for T', tests.uid('p181_t')) $$, '42501', null, 'a client cannot create plans for their trainer');
select tests.act_as('p181_n');
select throws_ok($$ insert into public.plans (name, user_id) values ('N plan', tests.uid('p181_c')) $$, '42501', null, 'an unlinked trainer cannot create plans');
select is_empty($$ update public.plans set name = 'N was here' where user_id = tests.uid('p181_c') returning id $$, 'an unlinked trainer cannot update plans');
select tests.act_as('p181_a');
select throws_ok($$ insert into public.routines (name, user_id) values ('A routine', tests.uid('p181_c')) $$, '42501', null, 'an archived trainer cannot create routines');
select tests.act_as('p181_p');
select throws_ok($$ insert into public.routines (name, user_id) values ('P routine', tests.uid('p181_c')) $$, '42501', null, 'a pending trainer cannot create routines');
select is((select count(*)::int from public.routines where user_id = tests.uid('p181_c')), 0, 'a pending trainer reads no routines');

select * from finish();
rollback;
