-- P35.1: Trainer Mode is granted, not self-served. Nobody switches on their own is_trainer; an
-- athlete requests coach access and only the admin approves or declines.
-- Actors: admin A; existing coach K; athletes U (approved), D (declined), X (never asks).
begin;
\ir _helpers.psql

select plan(33);

select tests.create_user('p351_a');
select tests.create_user('p351_k', true);
select tests.create_user('p351_u');
select tests.create_user('p351_d');
select tests.create_user('p351_x');
insert into public.app_admins (user_id) values (tests.uid('p351_a'));

-- The hole is closed: no account sets its own Trainer Mode, not even through the API
select tests.act_as('p351_u');
select throws_ok($$ update public.profiles set is_trainer = true where id = tests.uid('p351_u') $$,
  '42501', null, 'S1 an athlete cannot switch on their own Trainer Mode');
select throws_ok($$ update public.profiles set full_name = 'Sneaky', is_trainer = true where id = tests.uid('p351_u') $$,
  '42501', null, 'S2 ... not even alongside their name');
select lives_ok($$ update public.profiles set full_name = 'Still renames' where id = tests.uid('p351_u') $$,
  'S3 the name stays writable');
select tests.act_as('p351_k');
select throws_ok($$ update public.profiles set is_trainer = false where id = tests.uid('p351_k') $$,
  '42501', null, 'S4 a coach cannot flip the column either');
select tests.act_as_postgres();
select ok((select is_trainer from public.profiles where id = tests.uid('p351_k')), 'S5 an existing coach keeps Trainer Mode');
select ok(not (select is_trainer from public.profiles where id = tests.uid('p351_u')), 'S6 the athlete is still not a coach');

-- The requests table is out of reach
select tests.act_as('p351_u');
select throws_ok($$ select status from public.coach_access_requests $$, '42501', null, 'T1 an athlete cannot read requests');
select throws_ok($$ insert into public.coach_access_requests (user_id, status) values (tests.uid('p351_u'), 'approved') $$,
  '42501', null, 'T2 ... nor approve themselves by insert');
select tests.act_as_anon();
select throws_ok($$ select status from public.coach_access_requests $$, '42501', null, 'T3 anon cannot read requests');

-- Asking
select tests.act_as('p351_u');
select is(public.my_coach_access(), 'none', 'R1 before asking, the state is none');
select is(public.request_coach_access(), 'pending', 'R2 asking makes it pending');
select is(public.request_coach_access(), 'pending', 'R3 asking again is harmless');
select is(public.my_coach_access(), 'pending', 'R4 the athlete sees it pending');
select tests.act_as('p351_d');
select is(public.request_coach_access(), 'pending', 'R5 a second athlete asks');
select tests.act_as('p351_k');
select is(public.request_coach_access(), 'approved', 'R6 a coach asking is already approved');
select is(public.my_coach_access(), 'approved', 'R7 ... and reads approved');
select tests.act_as_anon();
select throws_ok($$ select public.request_coach_access() $$, '42501', null, 'R8 anon cannot ask');
select tests.act_as_postgres();
select is((select count(*)::int from public.coach_access_requests where user_id = tests.uid('p351_k')), 0,
  'R9 a coach''s question leaves no request behind');
-- One transaction shares one now(): make U's request the older one
update public.coach_access_requests set requested_at = now() - interval '1 hour' where user_id = tests.uid('p351_u');

-- Only the admin lists and decides
select tests.act_as('p351_k');
select throws_ok($$ select * from public.admin_list_coach_requests() $$, '42501', 'Not allowed', 'L1 a coach cannot list requests');
select throws_ok($$ select public.admin_decide_coach_request(tests.uid('p351_u'), true) $$, '42501', 'Not allowed',
  'L2 a coach cannot approve anyone');
select tests.act_as('p351_u');
select throws_ok($$ select public.admin_decide_coach_request(tests.uid('p351_u'), true) $$, '42501', 'Not allowed',
  'L3 an athlete cannot approve themselves');
select tests.act_as('p351_a');
select is((select array_agg(email order by requested_at, user_id)::text from public.admin_list_coach_requests()
           where user_id in (tests.uid('p351_u'), tests.uid('p351_d'))),
  '{p351_u@test.local,p351_d@test.local}', 'L4 the admin lists pending requests, oldest first');

select is(public.admin_decide_coach_request(tests.uid('p351_u'), true), 'approved', 'D1 the admin approves');
select is(public.admin_decide_coach_request(tests.uid('p351_d'), false), 'declined', 'D2 ... and declines');
select throws_ok($$ select public.admin_decide_coach_request(tests.uid('p351_u'), false) $$, 'P0002', 'Coach request not found',
  'D3 a decided request cannot be decided again');
select throws_ok($$ select public.admin_decide_coach_request(tests.uid('p351_x'), true) $$, 'P0002', 'Coach request not found',
  'D4 nobody becomes a coach without asking');
select is((select count(*)::int from public.admin_list_coach_requests() where user_id in (tests.uid('p351_u'), tests.uid('p351_d'))), 0,
  'D5 decided requests leave the list');

select tests.act_as_postgres();
select ok((select is_trainer from public.profiles where id = tests.uid('p351_u')), 'D6 approval switches Trainer Mode on');
select ok(not (select is_trainer from public.profiles where id = tests.uid('p351_d')), 'D7 a declined athlete stays an athlete');
select is((select decided_by from public.coach_access_requests where user_id = tests.uid('p351_u')), tests.uid('p351_a'),
  'D8 the request says which admin decided');

select tests.act_as('p351_u');
select is(public.my_coach_access(), 'approved', 'D9 the approved athlete reads approved');
select tests.act_as('p351_d');
select is(public.my_coach_access(), 'declined', 'D10 the declined athlete reads declined');
select is(public.request_coach_access(), 'pending', 'D11 ... and can ask again');

select * from finish();
rollback;
