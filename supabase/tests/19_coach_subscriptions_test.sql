-- P33.4: payment status. Only the admin sets and lists it; a coach reads their own plan, status
-- and paid-until date (not the note) and can't change it; nobody reads anyone else's.
-- Actors: admin A; coaches K and K2; athlete U.
begin;
\ir _helpers.psql

select plan(24);

select tests.create_user('p334_a');
select tests.create_user('p334_k', true);
select tests.create_user('p334_k2', true);
select tests.create_user('p334_u');
insert into public.app_admins (user_id) values (tests.uid('p334_a'));

-- Only the admin sets it
select tests.act_as('p334_k');
select throws_ok($$ select * from public.admin_set_coach_subscription(tests.uid('p334_k'), 'Pro', 'active', '2099-01-01', null) $$,
  '42501', 'Not allowed', 'W1 a coach cannot set their own payment status through the RPC');
select tests.act_as('p334_u');
select throws_ok($$ select * from public.admin_set_coach_subscription(tests.uid('p334_k'), 'Pro', 'active', '2099-01-01', null) $$,
  '42501', 'Not allowed', 'W2 an athlete cannot');
select tests.act_as_anon();
select throws_ok($$ select * from public.admin_set_coach_subscription(tests.uid('p334_k'), 'Pro', 'active', '2099-01-01', null) $$,
  '42501', null, 'W3 anon cannot');

select tests.act_as('p334_a');
select is((select (plan, status, paid_until, note)::text
           from public.admin_set_coach_subscription(tests.uid('p334_k'), '  Monthly  ', 'active', '2026-12-31', ' Transfer Dec ')),
  '(Monthly,active,2026-12-31,"Transfer Dec")', 'A1 the admin sets a record (trimmed)');
select is((select (plan, status, paid_until, note)::text
           from public.admin_set_coach_subscription(tests.uid('p334_k'), '', 'past_due', '2026-11-30', '   ')),
  '(,past_due,2026-11-30,)', 'A2 ... and replaces it; blank plan and note become null');
select tests.act_as_postgres();
select is((select updated_by from public.coach_subscriptions where coach_id = tests.uid('p334_k')), tests.uid('p334_a'),
  'A3 the record says which admin changed it');
select tests.act_as('p334_a');
select throws_ok($$ select * from public.admin_set_coach_subscription(tests.uid('p334_k'), null, 'paid', null, null) $$,
  '23514', null, 'A4 an unknown status is refused');
select throws_ok($$ select * from public.admin_set_coach_subscription(gen_random_uuid(), null, 'trial', null, null) $$,
  'P0002', 'Coach not found', 'A5 an unknown account is refused');
select throws_ok($$ select * from public.admin_set_coach_subscription(tests.uid('p334_k'), repeat('x', 61), 'trial', null, null) $$,
  '23514', null, 'A6 the plan is at most 60 characters');
select throws_ok($$ select * from public.admin_set_coach_subscription(tests.uid('p334_k'), null, 'trial', null, repeat('x', 501)) $$,
  '23514', null, 'A7 the note is at most 500 characters');
select lives_ok($$ select * from public.admin_set_coach_subscription(tests.uid('p334_k2'), 'Yearly', 'trial', null, 'Secret note') $$,
  'A8 the admin sets another coach''s record');

-- Only the admin lists every record
select is((select count(*)::int from public.admin_list_coach_subscriptions()
           where coach_id in (tests.uid('p334_k'), tests.uid('p334_k2'))), 2, 'L1 the admin lists every record');
select is((select note from public.admin_list_coach_subscriptions() where coach_id = tests.uid('p334_k2')), 'Secret note',
  'L2 ... with the note');
select tests.act_as('p334_k');
select throws_ok($$ select * from public.admin_list_coach_subscriptions() $$, '42501', 'Not allowed', 'L3 a coach cannot list them');
select tests.act_as_anon();
select throws_ok($$ select * from public.admin_list_coach_subscriptions() $$, '42501', null, 'L4 anon cannot');

-- A coach reads their own status, and nothing else
select tests.act_as('p334_k');
select is((select (plan, status, paid_until)::text from public.coach_subscriptions), '(,past_due,2026-11-30)',
  'C1 a coach sees only their own plan, status and paid-until date');
select throws_ok($$ select note from public.coach_subscriptions $$, '42501', null, 'C2 ... not the admin''s note');
select throws_ok($$ select updated_by from public.coach_subscriptions $$, '42501', null, 'C3 ... nor who changed it');
select throws_ok($$ update public.coach_subscriptions set status = 'active', paid_until = '2099-01-01' $$,
  '42501', null, 'C4 a coach cannot change their own payment status');
select throws_ok($$ insert into public.coach_subscriptions (coach_id, status) values (tests.uid('p334_k'), 'active') $$,
  '42501', null, 'C5 ... nor create one');
select throws_ok($$ delete from public.coach_subscriptions $$, '42501', null, 'C6 ... nor delete it');
select tests.act_as('p334_u');
select is((select count(*)::int from public.coach_subscriptions), 0, 'C7 an athlete sees no records');
select tests.act_as_anon();
select throws_ok($$ select status from public.coach_subscriptions $$, '42501', null, 'C8 anon cannot read them');

-- Unchanged after the coach's attempts
select tests.act_as_postgres();
select is((select (status, paid_until)::text from public.coach_subscriptions where coach_id = tests.uid('p334_k')),
  '(past_due,2026-11-30)', 'C9 the record is unchanged');

select * from finish();
rollback;
