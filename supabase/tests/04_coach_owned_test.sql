-- P18.4: the coach owns what they wrote, the client owns what they did, and the coach keeps
-- the client's history up to the unlink date (ADR 14, 15).
-- Actors: coach K, co-coach K2, client C, stranger S.
begin;
\ir _helpers.psql

select plan(37);

select tests.create_user('p184_k', true);
select tests.create_user('p184_k2', true);
select tests.create_user('p184_c');
select tests.create_user('p184_s');
select tests.make_link('p184_k', 'p184_c');
select tests.make_link('p184_k2', 'p184_c');

select tests.act_as('p184_k');
insert into public.plans (name, user_id) values ('K plan', tests.uid('p184_c')), ('K plan 2', tests.uid('p184_c'));
insert into public.routines (name, user_id, plan_id) values ('K routine', tests.uid('p184_c'), tests.plan('K plan'));
insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min) values (tests.routine('K routine'), tests.exercise(), 4, 6);
insert into public.routines (name, user_id) values ('K loose', tests.uid('p184_c'));

select tests.act_as('p184_k2');
insert into public.plans (name, user_id) values ('K2 plan', tests.uid('p184_c'));

select tests.act_as('p184_c');
insert into public.plans (name, user_id) values ('C plan', tests.uid('p184_c'));
insert into public.routines (name, user_id, plan_id) values ('C routine', tests.uid('p184_c'), tests.plan('C plan'));
insert into public.workout_sessions (title, user_id, started_at) values ('Before unlink', tests.uid('p184_c'), now() - interval '2 hours');

-- C1–C11: the client reads coach items but can't change them
select is((select created_by from public.plans where id = tests.plan('K plan')), tests.uid('p184_k'), 'C1 client sees the coach plan, attributed to the coach');
select is((select count(*)::int from public.routines where id = tests.routine('K routine')), 1, 'C2 client sees the coach routine');
select is((select count(*)::int from public.routine_exercises where routine_id = tests.routine('K routine')), 1, 'C3 client sees the coach routine''s exercises');
select is_empty($$ update public.plans set name = 'Mine' where id = tests.plan('K plan') returning id $$, 'C4 client cannot rename a coach plan');
select is_empty($$ delete from public.plans where id = tests.plan('K plan') returning id $$, 'C5 client cannot delete a coach plan');
select is_empty($$ update public.routines set name = 'Mine' where id = tests.routine('K routine') returning id $$, 'C6 client cannot rename a coach routine');
select is_empty($$ delete from public.routines where id = tests.routine('K routine') returning id $$, 'C7 client cannot delete a coach routine');
select is_empty($$ delete from public.routine_exercises where routine_id = tests.routine('K routine') returning id $$, 'C8 client cannot remove exercises from a coach routine');
select throws_ok($$ insert into public.routine_exercises (routine_id, exercise_id) values (tests.routine('K routine'), tests.exercise(2)) $$, '42501', null, 'C9 client cannot add exercises to a coach routine');
select throws_ok($$ update public.routines set plan_id = tests.plan('K plan') where id = tests.routine('C routine') $$, '42501', null, 'C10 client cannot file their routine into a coach plan');
select is_empty($$ update public.routines set plan_id = null where id = tests.routine('K routine') returning id $$, 'C11 client cannot move a coach routine out of its plan');

-- T1a–h: the coach has full control of their own items only
select tests.act_as('p184_k');
select isnt_empty($$ update public.plans set name = 'K plan' where id = tests.plan('K plan') returning id $$, 'T1a coach updates their plan');
select isnt_empty($$ update public.routine_exercises set sets = 5 where routine_id = tests.routine('K routine') returning id $$, 'T1b coach edits their routine''s exercises');
select is_empty($$ update public.plans set name = 'X' where id = tests.plan('C plan') returning id $$, 'T1c coach cannot rename the client''s plan');
select is_empty($$ delete from public.routines where id = tests.routine('C routine') returning id $$, 'T1d coach cannot delete the client''s routine');
select is_empty($$ update public.plans set name = 'X' where id = tests.plan('K2 plan') returning id $$, 'T1e coach cannot rename a co-coach''s plan');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p184_c')), 1, 'T1f coach reads the client''s sessions');
select throws_ok($$ update public.routines set plan_id = tests.plan('C plan') where id = tests.routine('K loose') $$, '42501', null, 'T1g coach cannot file their routine into the client''s plan');
select isnt_empty($$ delete from public.routines where id = tests.routine('K loose') returning id $$, 'T1h coach deletes their routine');

-- T2a–f: a co-coach can't read or change the other coach's items (P30.1), only the client's own
select tests.act_as('p184_k2');
select is((select count(*)::int from public.plans where id = tests.plan('K plan')), 0, 'T2a co-coach cannot read the other coach''s plan');
select is_empty($$ delete from public.plans where id = tests.plan('K plan') returning id $$, 'T2b co-coach cannot delete it');
select is((select count(*)::int from public.routines where created_by = tests.uid('p184_k')), 0, 'T2c co-coach cannot read the other coach''s routines');
select is((select count(*)::int from public.routine_exercises where routine_id = tests.routine('K routine')), 0, 'T2d ... nor their exercises');
select results_eq($$ select name from public.plans where user_id = tests.uid('p184_c') order by name $$,
  $$ values ('C plan'), ('K2 plan') $$, 'T2e co-coach reads the client''s own plan and their own');
select tests.act_as('p184_c');
select results_eq($$ select name from public.plans order by name $$,
  $$ values ('C plan'), ('K plan'), ('K plan 2'), ('K2 plan') $$, 'T2f the client reads the plans of every coach');

-- Unlink through the real RPC; the client logs a workout during the gap
select tests.act_as('p184_c');
select public.archive_trainer_link(tests.link('p184_k', 'p184_c'));
insert into public.workout_sessions (title, user_id, started_at) values ('During gap', tests.uid('p184_c'), now() + interval '1 minute');
select isnt((select ended_at from public.trainer_clients where id = tests.link('p184_k', 'p184_c')), null, 'R1 unlink sets ended_at');
select is((select count(*)::int from public.plans where created_by = tests.uid('p184_k')), 0, 'R2 the coach''s plans are hidden from the client after unlink');

-- TAa–e: the archived coach keeps their plans and the pre-unlink history, nothing else
select tests.act_as('p184_k');
select is((select count(*)::int from public.plans where id = tests.plan('K plan')), 1, 'TAa archived coach still reads their own plan');
select is((select count(*)::int from public.plans where id = tests.plan('C plan')), 0, 'TAb archived coach no longer reads the client''s plans');
select results_eq($$ select title from public.workout_sessions where user_id = tests.uid('p184_c') $$, $$ values ('Before unlink') $$, 'TAc archived coach reads only sessions started before ended_at');
select is_empty($$ update public.plans set name = 'X' where id = tests.plan('K plan') returning id $$, 'TAd archived coach cannot edit their plan');
select isnt_empty($$ delete from public.plans where id = tests.plan('K plan 2') returning id $$, 'TAe archived coach can delete their plan');

-- Re-link through the real RPCs
create temp table relink as select * from public.create_trainer_invite(null);
grant select on relink to authenticated;
select tests.act_as('p184_c');
select public.accept_trainer_invite(null, (select invite_code from relink));
select is((select ended_at from public.trainer_clients where id = tests.link('p184_k', 'p184_c')), null, 'R3 re-link clears ended_at');
select results_eq($$ select name from public.plans where created_by = tests.uid('p184_k') $$, $$ values ('K plan') $$, 'R4 the coach''s remaining plan is back for the client');
select tests.act_as('p184_k');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p184_c')), 2, 'R5 the re-linked coach sees the whole history, including the gap');

-- S1–S2: a stranger sees nothing
select tests.act_as('p184_s');
select is((select count(*)::int from public.plans where user_id = tests.uid('p184_c')), 0, 'S1 a stranger reads no plans');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p184_c')), 0, 'S2 a stranger reads no sessions');

select * from finish();
rollback;
