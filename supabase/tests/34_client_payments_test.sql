-- P42.1: payment settings and client fees. Each coach reads and writes only their own; a fee is
-- written only for a current client and stays readable (and removable) after the client leaves.
-- Actors: coach K with active client C and archived client X; coach K2, also coaching C;
-- athlete S (nobody's client); R, a coach whose Trainer Mode was revoked, with active client C.
begin;
\ir _helpers.psql

select plan(42);

select tests.create_user('p421_k', true);
select tests.create_user('p421_k2', true);
select tests.create_user('p421_r', true);
select tests.create_user('p421_c');
select tests.create_user('p421_x');
select tests.create_user('p421_s');
select tests.make_link('p421_k', 'p421_c');
select tests.make_link('p421_k', 'p421_x', 'archived');
select tests.make_link('p421_k2', 'p421_c');
select tests.make_link('p421_r', 'p421_c');
update public.profiles set is_trainer = false where id = tests.uid('p421_r');

-- Settings: the coach's own row, upserted the way the app does it (trainer_id from the default)
select tests.act_as('p421_k');
select lives_ok($$
  insert into public.coach_payment_settings (currency, payment_alias, payment_holder, default_fee, due_day, grace_days)
  values ('ARS', 'juan.coach.mp', 'Juan Pérez', 40000, 10, 5)
  on conflict (trainer_id) do update set default_fee = excluded.default_fee
$$, 'S1 a coach saves their settings without sending trainer_id');
select is((select trainer_id from public.coach_payment_settings), tests.uid('p421_k'), 'S2 the row is theirs');
select lives_ok($$
  insert into public.coach_payment_settings (currency, default_fee, due_day, grace_days)
  values ('USD', 45000, 5, 3)
  on conflict (trainer_id) do update
    set currency = excluded.currency, default_fee = excluded.default_fee, due_day = excluded.due_day, grace_days = excluded.grace_days
$$, 'S3 saving again updates the same row');
select is((select (currency, default_fee, due_day, grace_days)::text from public.coach_payment_settings), '(USD,45000.00,5,3)',
  'S4 ... with the new values');
select is((select count(*)::int from public.coach_payment_settings), 1, 'S5 still one row');
select ok((select updated_at >= created_at from public.coach_payment_settings), 'S6 updated_at is kept');
select throws_ok(format($$ insert into public.coach_payment_settings (trainer_id) values (%L) $$, tests.uid('p421_k2')),
  '42501', null, 'S7 a coach cannot write settings for another coach');

-- Settings: limits
select throws_ok($$ update public.coach_payment_settings set due_day = 0 $$, '23514', null, 'L1 due day 0 is refused');
select throws_ok($$ update public.coach_payment_settings set due_day = 29 $$, '23514', null, 'L2 due day 29 is refused');
select throws_ok($$ update public.coach_payment_settings set grace_days = 29 $$, '23514', null, 'L3 more than 28 grace days is refused');
select throws_ok($$ update public.coach_payment_settings set grace_days = -1 $$, '23514', null, 'L4 negative grace days are refused');
select throws_ok($$ update public.coach_payment_settings set currency = 'ars' $$, '23514', null, 'L5 a currency must be a 3-letter code');
select throws_ok($$ update public.coach_payment_settings set default_fee = 0 $$, '23514', null, 'L6 a zero default fee is refused');
select throws_ok($$ update public.coach_payment_settings set payment_alias = repeat('a', 61) $$, '23514', null, 'L7 an alias over 60 is refused');
select throws_ok($$ update public.coach_payment_settings set payment_holder = repeat('a', 101) $$, '23514', null, 'L8 a holder over 100 is refused');
select throws_ok($$ update public.coach_payment_settings set payment_instructions = repeat('a', 301) $$, '23514', null,
  'L9 instructions over 300 are refused');
select throws_ok($$ update public.coach_payment_settings set payment_alias = '' $$, '23514', null, 'L10 an empty alias is refused (the app sends null)');

-- Settings: nobody else sees or changes them
select tests.act_as('p421_k2');
select is((select count(*)::int from public.coach_payment_settings), 0, 'P1 another coach sees no settings');
update public.coach_payment_settings set default_fee = 1 where trainer_id = tests.uid('p421_k');
select tests.act_as('p421_c');
select is((select count(*)::int from public.coach_payment_settings), 0, 'P2 the client sees no settings (until P42.5)');
delete from public.coach_payment_settings;
select tests.act_as_postgres();
select is((select default_fee from public.coach_payment_settings where trainer_id = tests.uid('p421_k')), 45000.00::numeric,
  'P3 another coach and the client changed and deleted nothing');
select tests.act_as_anon();
select throws_ok($$ select * from public.coach_payment_settings $$, '42501', null, 'P4 anon cannot read settings');
select throws_ok($$ select * from public.client_fees $$, '42501', null, 'P5 anon cannot read fees');

-- Fees: only for a current client
select tests.act_as('p421_k');
select lives_ok($$
  insert into public.client_fees (client_id, amount, due_day, start_month)
  values (tests.uid('p421_c'), 38000, 15, '2026-12-01')
  on conflict (trainer_id, client_id) do update set amount = excluded.amount
$$, 'F1 a coach sets a fee for a current client');
select is((select (trainer_id, amount, due_day, start_month, paused)::text from public.client_fees),
  format('(%s,38000.00,15,2026-12-01,f)', tests.uid('p421_k')), 'F2 the fee is stored as the coach''s');
select lives_ok($$
  insert into public.client_fees (client_id, amount, due_day, start_month, paused)
  values (tests.uid('p421_c'), null, null, '2027-01-01', true)
  on conflict (trainer_id, client_id) do update
    set amount = excluded.amount, due_day = excluded.due_day, start_month = excluded.start_month, paused = excluded.paused
$$, 'F3 setting it again updates it (default amount and due day, paused)');
select is((select (amount, due_day, start_month, paused)::text from public.client_fees), '(,,2027-01-01,t)', 'F4 ... with the new values');
select throws_ok(format($$ insert into public.client_fees (client_id, start_month) values (%L, '2026-12-01') $$, tests.uid('p421_x')),
  '42501', null, 'F5 not for a client who left');
select throws_ok(format($$ insert into public.client_fees (client_id, start_month) values (%L, '2026-12-01') $$, tests.uid('p421_s')),
  '42501', null, 'F6 not for someone who isn''t a client');
select throws_ok(format($$ insert into public.client_fees (trainer_id, client_id, start_month) values (%L, %L, '2026-12-01') $$,
  tests.uid('p421_k2'), tests.uid('p421_c')), '42501', null, 'F7 not in another coach''s name');
select throws_ok($$ update public.client_fees set start_month = '2027-01-15' $$, '23514', null, 'F8 the start month is the 1st of a month');
select throws_ok($$ update public.client_fees set amount = -1 $$, '23514', null, 'F9 a negative fee is refused');
select throws_ok($$ update public.client_fees set due_day = 31 $$, '23514', null, 'F10 due day 31 is refused');

-- Fees: a coach whose Trainer Mode was revoked can't set one
select tests.act_as('p421_r');
select throws_ok(format($$ insert into public.client_fees (client_id, start_month) values (%L, '2026-12-01') $$, tests.uid('p421_c')),
  '42501', null, 'F11 a coach without Trainer Mode cannot set a fee');

-- Fees: nobody else sees or changes them
select tests.act_as('p421_k2');
select is((select count(*)::int from public.client_fees), 0, 'Q1 another coach of the same client sees no fee');
update public.client_fees set amount = 1;
delete from public.client_fees;
select tests.act_as('p421_c');
select is((select count(*)::int from public.client_fees), 0, 'Q2 the client sees no fee (until P42.5)');
select throws_ok(format($$ insert into public.client_fees (trainer_id, client_id, start_month) values (%L, %L, '2026-12-01') $$,
  tests.uid('p421_k'), tests.uid('p421_c')), '42501', null, 'Q3 the client cannot set their own fee');
select tests.act_as_postgres();
select is((select (amount, paused)::text from public.client_fees where trainer_id = tests.uid('p421_k')), '(,t)',
  'Q4 another coach and the client changed nothing');

-- After the client leaves: the fee stays readable and removable, but can't be changed
update public.trainer_clients set status = 'archived', ended_at = now()
 where trainer_id = tests.uid('p421_k') and client_id = tests.uid('p421_c');
select tests.act_as('p421_k');
select is((select count(*)::int from public.client_fees), 1, 'A1 the coach still sees the fee of a client who left');
select throws_ok($$ update public.client_fees set paused = false $$, '42501', null, 'A2 ... but can''t change it');
select lives_ok($$ delete from public.client_fees $$, 'A3 ... and can remove it');
select is((select count(*)::int from public.client_fees), 0, 'A4 the fee is gone');

-- Removing settings
select lives_ok($$ delete from public.coach_payment_settings $$, 'D1 a coach can remove their settings');

select * from finish();
rollback;
