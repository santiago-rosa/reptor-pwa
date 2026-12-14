-- P33.3: the admin's coach detail. Only the admin reads it; it shows one coach's numbers and
-- their active clients with counts and dates, never contents.
-- Actors: admin A; coach K (clients C1 and C2 active, C3 archived, C4 pending); athlete U.
begin;
\ir _helpers.psql

select plan(21);

select tests.create_user('p333_a');
select tests.create_user('p333_k', true);
select tests.create_user('p333_u');
select tests.create_user('p333_c1');
select tests.create_user('p333_c2');
select tests.create_user('p333_c3');
select tests.create_user('p333_c4');
select tests.make_link('p333_k', 'p333_c1');
select tests.make_link('p333_k', 'p333_c2');
select tests.make_link('p333_k', 'p333_c3', 'archived');
select tests.make_link('p333_k', 'p333_c4', 'pending');
insert into public.app_admins (user_id) values (tests.uid('p333_a'));
-- C1 linked 10 days ago (acceptance is the link's last change), C2 today. set_updated_at would
-- overwrite the date with now(), so it's written with the trigger off.
alter table public.trainer_clients disable trigger trainer_clients_set_updated_at;
update public.trainer_clients set updated_at = now() - interval '10 days' where id = tests.link('p333_k', 'p333_c1');
alter table public.trainer_clients enable trigger trainer_clients_set_updated_at;

-- K's work: 2 plans for clients (one edited 40 days ago), a template plan, a template routine
-- outside it, a routine inside the template plan, their own plan (not coaching).
insert into public.plans (user_id, name, created_by, is_template, updated_at) values
  (tests.uid('p333_c1'), 'C1 plan', tests.uid('p333_k'), false, now() - interval '2 days'),
  (tests.uid('p333_c3'), 'C3 old plan', tests.uid('p333_k'), false, now() - interval '40 days'),
  (tests.uid('p333_k'), 'K template', tests.uid('p333_k'), true, now() - interval '5 days'),
  (tests.uid('p333_k'), 'K own', tests.uid('p333_k'), false, now());
insert into public.routines (user_id, plan_id, name, created_by, is_template, updated_at) values
  (tests.uid('p333_k'), null, 'K template day', tests.uid('p333_k'), true, now() - interval '3 days'),
  (tests.uid('p333_k'), tests.plan('K template', 'p333_k'), 'K template plan day', tests.uid('p333_k'), true, now() - interval '50 days');
-- C1: 2 workouts this month (one reviewed by K yesterday), 1 older, 1 unfinished. C2: none.
insert into public.workout_sessions (user_id, title, started_at, finished_at, reviewed_at, reviewed_by) values
  (tests.uid('p333_c1'), 'C1 a', now() - interval '1 day', now() - interval '1 day', now() - interval '1 day', tests.uid('p333_k')),
  (tests.uid('p333_c1'), 'C1 b', now() - interval '20 days', now() - interval '20 days', null, null),
  (tests.uid('p333_c1'), 'C1 old', now() - interval '45 days', now() - interval '45 days', now() - interval '44 days', tests.uid('p333_k')),
  (tests.uid('p333_c1'), 'C1 open', now(), null, null, null);

-- Refused to everyone but the admin
select tests.act_as('p333_k');
select throws_ok($$ select * from public.admin_get_coach(tests.uid('p333_k')) $$, '42501', 'Not allowed', 'R1 a coach cannot read a coach''s detail, even their own');
select throws_ok($$ select * from public.admin_list_coach_clients(tests.uid('p333_k')) $$, '42501', 'Not allowed', 'R2 ... nor the client list');
select tests.act_as('p333_u');
select throws_ok($$ select * from public.admin_get_coach(tests.uid('p333_k')) $$, '42501', 'Not allowed', 'R3 an athlete cannot');
select throws_ok($$ select * from public.admin_list_coach_clients(tests.uid('p333_k')) $$, '42501', 'Not allowed', 'R4 ... either');
select tests.act_as_anon();
select throws_ok($$ select * from public.admin_get_coach(gen_random_uuid()) $$, '42501', null, 'R5 anon cannot');
select throws_ok($$ select * from public.admin_list_coach_clients(gen_random_uuid()) $$, '42501', null, 'R6 anon cannot list clients');
select tests.act_as('p333_k');
select throws_ok($$ select private.admin_coach_last_activity(tests.uid('p333_k')) $$, '42501', null, 'R7 the last-activity helper is not callable through the API');

-- The coach
select tests.act_as('p333_a');
create temp table k on commit drop as select * from public.admin_get_coach(tests.uid('p333_k'));
select is((select count(*)::int from k), 1, 'D1 one row for the coach');
select is((select (email, is_trainer, active_clients, pending_invites)::text from k),
  '(p333_k@test.local,t,2,1)', 'D2 email, Trainer Mode, active clients and pending invites');
select is((select client_plans from k), 2, 'D3 plans for clients, current or former (not their own, not templates)');
select is((select templates from k), 2, 'D4 templates: the template plan and the routine outside it');
select is((select plan_edits_last_30_days from k), 3, 'D5 plans and routines changed in 30 days (client plan, template plan, template routine)');
select is((select feedback_last_30_days from k), 1, 'D6 feedback in the last 30 days');
select is((select last_activity_at from k), now() - interval '1 day', 'D7 last activity, as in the coaches list');
select is((select last_activity_at from public.admin_list_coaches() where coach_id = tests.uid('p333_k')),
  now() - interval '1 day', 'D8 the coaches list still agrees after moving the rule into the helper');
select is((select count(*)::int from public.admin_get_coach(gen_random_uuid())), 0, 'D9 no row for an unknown id');

-- Their clients
create temp table cl on commit drop as select * from public.admin_list_coach_clients(tests.uid('p333_k'));
select set_eq($$ select client_id from cl $$, $$ values (tests.uid('p333_c1')), (tests.uid('p333_c2')) $$,
  'C1 active clients only (not archived or pending)');
select is((select (email, workouts_last_30_days)::text from cl where client_id = tests.uid('p333_c1')),
  '(p333_c1@test.local,2)', 'C2 finished workouts in the last 30 days (not older or unfinished)');
select is((select last_workout_at from cl where client_id = tests.uid('p333_c1')), now() - interval '1 day', 'C3 last finished workout');
select is((select linked_since from cl where client_id = tests.uid('p333_c1')), now() - interval '10 days', 'C4 linked since the link became active');
select is((select (workouts_last_30_days, last_workout_at)::text from cl where client_id = tests.uid('p333_c2')),
  '(0,)', 'C5 a client who has not trained: zero and no date');

select * from finish();
rollback;
