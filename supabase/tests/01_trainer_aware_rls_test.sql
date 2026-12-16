-- P16.1: trainer-aware RLS, attribution, profiles and grants.
-- Actors: trainer T (also the client of coach H), client C with two trainers (T, T2),
-- pending trainer P, archived trainer A, unrelated user U, anon.
begin;
\ir _helpers.psql

select plan(32);

select tests.create_user('p16_t', true);
select tests.create_user('p16_t2', true);
select tests.create_user('p16_h', true);
select tests.create_user('p16_p', true);
select tests.create_user('p16_a', true);
select tests.create_user('p16_c');
select tests.create_user('p16_u');
select tests.make_link('p16_t', 'p16_c');
select tests.make_link('p16_t2', 'p16_c');
select tests.make_link('p16_h', 'p16_t');
select tests.make_link('p16_a', 'p16_c', 'archived');
insert into public.trainer_clients (trainer_id, invite_email) values (tests.uid('p16_p'), 'p16_c@test.local');

-- Every public table has RLS on
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0,
  'RLS is enabled on every public table');

-- Client data
select tests.act_as('p16_c');
insert into public.plans (name, user_id) values ('C plan', tests.uid('p16_c'));
insert into public.routines (name, user_id, plan_id) values ('C routine', tests.uid('p16_c'), tests.plan('C plan'));
insert into public.workout_sessions (title, user_id) values ('C session', tests.uid('p16_c'));
insert into public.session_exercises (session_id, exercise_id) values (tests.session('C session'), tests.exercise());
select is((select created_by from public.plans where name = 'C plan'), tests.uid('p16_c'), 'created_by defaults to the author');

-- Attribution can't be spoofed or changed
insert into public.plans (name, user_id, created_by) values ('Spoofed', tests.uid('p16_c'), tests.uid('p16_t'));
select is((select created_by from public.plans where name = 'Spoofed'), tests.uid('p16_c'), 'created_by is forced to auth.uid() on insert');
update public.plans set created_by = tests.uid('p16_t') where name = 'Spoofed';
select is((select created_by from public.plans where name = 'Spoofed'), tests.uid('p16_c'), 'created_by is immutable on update');
select throws_ok(
  $$ update public.plans set user_id = tests.uid('p16_u') where name = 'C plan' $$,
  '42501', 'user_id cannot be changed', 'plans.user_id is immutable');
select throws_ok(
  $$ update public.routines set user_id = tests.uid('p16_u') where name = 'C routine' $$,
  '42501', 'user_id cannot be changed', 'routines.user_id is immutable');

-- Profiles: own row and linked users only; only full_name is writable (is_trainer is granted since P35.1)
select is((select count(*)::int from public.profiles where id = tests.uid('p16_c')), 1, 'a user reads their own profile');
select is((select count(*)::int from public.profiles where id in (tests.uid('p16_t'), tests.uid('p16_t2'))), 2, 'a client reads both trainers'' profiles');
select is((select count(*)::int from public.profiles where id = tests.uid('p16_a')), 1, 'an archived trainer''s profile stays readable (badges)');
select is((select count(*)::int from public.profiles where id = tests.uid('p16_u')), 0, 'an unrelated profile is hidden');
select lives_ok($$ update public.profiles set full_name = 'Renamed' where id = tests.uid('p16_c') $$, 'full_name is writable');
select throws_ok($$ update public.profiles set email = 'x@test.local' where id = tests.uid('p16_c') $$, '42501', null, 'email is not writable');
select is_empty($$ update public.profiles set full_name = 'Hacked' where id = tests.uid('p16_u') returning id $$, 'another user''s profile is not writable');

-- Exercises: readable, not writable
select isnt_empty($$ select 1 from public.exercises limit 1 $$, 'the exercise catalog is readable');
select throws_ok($$ delete from public.exercises where id = tests.exercise() $$, '42501', null, 'the exercise catalog is not deletable (P23.1: no delete privilege)');

-- trainer_clients: read-only for participants; writes only through the RPCs
select throws_ok($$ insert into public.trainer_clients (trainer_id, client_id, status) values (tests.uid('p16_u'), tests.uid('p16_c'), 'active') $$,
  '42501', null, 'no direct insert into trainer_clients');
select throws_ok($$ update public.trainer_clients set status = 'archived' where client_id = tests.uid('p16_c') $$,
  '42501', null, 'no direct update of trainer_clients');
select is((select count(*)::int from public.trainer_clients where client_id = tests.uid('p16_c')), 3, 'a client sees their own links (2 active, 1 archived)');

-- Active trainers (both of them) read the client's data and write plans for them
select tests.act_as('p16_t');
select is((select count(*)::int from public.plans where user_id = tests.uid('p16_c')), 2, 'an active trainer reads the client''s plans');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p16_c')), 1, 'an active trainer reads the client''s sessions');
select is((select count(*)::int from public.session_exercises where session_id = tests.session('C session')), 1, 'an active trainer reads session details');
select lives_ok($$ insert into public.plans (name, user_id) values ('T plan for C', tests.uid('p16_c')) $$, 'an active trainer creates a plan for the client');
select is((select created_by from public.plans where name = 'T plan for C'), tests.uid('p16_t'), 'the trainer''s plan is attributed to the trainer');
select tests.act_as('p16_t2');
select is((select count(*)::int from public.plans where user_id = tests.uid('p16_c')), 2, 'a second trainer reads the client''s own plans, not the first trainer''s (P30.1)');

-- Trainers never write a client's sessions (ADR 4)
select tests.act_as('p16_t');
select throws_ok($$ insert into public.workout_sessions (title, user_id) values ('Fake', tests.uid('p16_c')) $$, '42501', null, 'a trainer cannot log a session for the client');
select is_empty($$ update public.workout_sessions set title = 'Edited' where user_id = tests.uid('p16_c') returning id $$, 'a trainer cannot edit the client''s sessions');
select is_empty($$ delete from public.workout_sessions where user_id = tests.uid('p16_c') returning id $$, 'a trainer cannot delete the client''s sessions');

-- A trainer who is also a client: their coach reads their data
select tests.act_as('p16_t');
insert into public.plans (name, user_id) values ('T own plan', tests.uid('p16_t'));
select tests.act_as('p16_h');
select is((select count(*)::int from public.plans where name = 'T own plan'), 1, 'a trainer''s own coach reads their plans');

-- Pending, archived and unrelated users get nothing
select tests.act_as('p16_p');
select is((select count(*)::int from public.plans where user_id = tests.uid('p16_c')), 0, 'a pending trainer reads nothing');
select tests.act_as('p16_a');
select throws_ok($$ insert into public.plans (name, user_id) values ('A plan', tests.uid('p16_c')) $$, '42501', null, 'an archived trainer cannot create plans');
select tests.act_as('p16_u');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p16_c')), 0, 'an unrelated user reads no sessions');

select tests.act_as_anon();
select is((select count(*)::int from public.plans), 0, 'anon reads no plans');

select * from finish();
rollback;
