-- P33.2: the admin's coaches overview. Only the admin reads it; it lists every Trainer Mode account
-- with client and invite counts, and last activity counts coaching work only.
-- Actors: admin A; coach K (clients C1 active, C2 pending, C3 archived); coach K2 (only their own
-- training); coach K3 (no activity at all); athlete U (not a coach).
begin;
\ir _helpers.psql

select plan(13);

select tests.create_user('p332_a');
select tests.create_user('p332_k', true);
select tests.create_user('p332_k2', true);
select tests.create_user('p332_k3', true);
select tests.create_user('p332_u');
select tests.create_user('p332_c1');
select tests.create_user('p332_c2');
select tests.create_user('p332_c3');
select tests.make_link('p332_k', 'p332_c1');
select tests.make_link('p332_k', 'p332_c2', 'pending');
select tests.make_link('p332_k', 'p332_c3', 'archived');
insert into public.app_admins (user_id) values (tests.uid('p332_a'));

-- Fixtures written as postgres, so created_by and the timestamps are kept as given
-- K: their own plan edited just now (not coaching), a client's plan 3 days ago, a template
-- routine 2 days ago, feedback on the client's workout 1 day ago.
insert into public.plans (user_id, name, created_by, updated_at) values
  (tests.uid('p332_k'), 'K own plan', tests.uid('p332_k'), now()),
  (tests.uid('p332_c1'), 'C1 plan', tests.uid('p332_k'), now() - interval '3 days');
insert into public.routines (user_id, name, created_by, is_template, updated_at) values
  (tests.uid('p332_k'), 'K template', tests.uid('p332_k'), true, now() - interval '2 days');
insert into public.workout_sessions (user_id, title, started_at, finished_at, reviewed_at, reviewed_by) values
  (tests.uid('p332_c1'), 'C1 workout', now() - interval '1 day', now() - interval '1 day',
   now() - interval '1 day', tests.uid('p332_k'));
-- K2: only their own training
insert into public.plans (user_id, name, created_by, updated_at) values
  (tests.uid('p332_k2'), 'K2 own plan', tests.uid('p332_k2'), now());
insert into public.routines (user_id, name, created_by, updated_at) values
  (tests.uid('p332_k2'), 'K2 own routine', tests.uid('p332_k2'), now());

-- Refused to everyone but the admin
select tests.act_as('p332_k');
select throws_ok($$ select * from public.admin_list_coaches() $$, '42501', 'Not allowed', 'R1 a coach cannot list coaches');
select tests.act_as('p332_u');
select throws_ok($$ select * from public.admin_list_coaches() $$, '42501', 'Not allowed', 'R2 an athlete cannot');
select tests.act_as_anon();
select throws_ok($$ select * from public.admin_list_coaches() $$, '42501', null, 'R3 anon cannot');

-- The admin's view (only this file's users)
select tests.act_as('p332_a');
create temp table mine on commit drop as
  select c.* from public.admin_list_coaches() c
   where c.coach_id = any(array[tests.uid('p332_a'), tests.uid('p332_k'), tests.uid('p332_k2'), tests.uid('p332_k3'),
                                tests.uid('p332_u'), tests.uid('p332_c1'), tests.uid('p332_c2'), tests.uid('p332_c3')]);

select set_eq($$ select coach_id from mine $$,
  $$ select unnest(array[tests.uid('p332_k'), tests.uid('p332_k2'), tests.uid('p332_k3')]) $$,
  'C1 every Trainer Mode account is listed, and nobody else');
select is((select email from mine where coach_id = tests.uid('p332_k')), 'p332_k@test.local', 'C2 with their email');
select is((select full_name from mine where coach_id = tests.uid('p332_k')), 'p332_k', 'C3 ... and name');
select isnt((select signed_up_at from mine where coach_id = tests.uid('p332_k')), null, 'C4 ... and sign-up date');
select is((select active_clients from mine where coach_id = tests.uid('p332_k')), 1, 'C5 active clients only (not pending or archived)');
select is((select pending_invites from mine where coach_id = tests.uid('p332_k')), 1, 'C6 pending invites');
select is((select last_activity_at from mine where coach_id = tests.uid('p332_k')), now() - interval '1 day',
  'A1 last activity: the latest of client plans, templates and feedback (own training ignored)');
select is((select last_activity_at from mine where coach_id = tests.uid('p332_k2')), null,
  'A2 a coach''s own training is not coaching activity');
select is((select (active_clients, pending_invites, last_activity_at)::text from mine where coach_id = tests.uid('p332_k3')),
  '(0,0,)', 'A3 a coach with nothing yet: zeros and no activity');

-- Nothing an athlete or coach can read changed: the coach still can't see the admin list
select tests.act_as('p332_k');
select throws_ok($$ select * from public.app_admins $$, '42501', null, 'R4 the admin list stays closed');

select * from finish();
rollback;
