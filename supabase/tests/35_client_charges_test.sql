-- P42.2: monthly charges and payments. ensure_client_charges() creates each month once, from the
-- start month, at that month's fee and due day; paused fees and clients who left aren't charged;
-- a removed charge stays removed. Payments add up to at most the charge, take their coach and
-- client from it, and are private to the coach.
-- Actors: coach K (default fee 1000, due day 28) with clients C and D, and X who left; coach K2
-- (no settings) also coaching C; R, a coach whose Trainer Mode was revoked, also coaching C;
-- coach K3 (due day 1) with client E, for the next-month rule.
begin;
\ir _helpers.psql

select plan(55);

select tests.create_user('p422_k', true);
select tests.create_user('p422_k2', true);
select tests.create_user('p422_r', true);
select tests.create_user('p422_k3', true);
select tests.create_user('p422_c');
select tests.create_user('p422_d');
select tests.create_user('p422_x');
select tests.create_user('p422_e');
select tests.make_link('p422_k', 'p422_c');
select tests.make_link('p422_k', 'p422_d');
select tests.make_link('p422_k', 'p422_x', 'archived');
select tests.make_link('p422_k2', 'p422_c');
select tests.make_link('p422_r', 'p422_c');
select tests.make_link('p422_k3', 'p422_e');

-- Months relative to today: m0 is this month
create temp table m on commit drop as
  select date_trunc('month', current_date)::date as m0,
         (date_trunc('month', current_date) - interval '1 month')::date as m1,
         (date_trunc('month', current_date) - interval '2 months')::date as m2;
grant select on m to authenticated, anon;

-- Setup as the database: settings and fees (X's and R's can't be written through the API any more)
insert into public.coach_payment_settings (trainer_id, default_fee, due_day) values (tests.uid('p422_k'), 1000, 28);
insert into public.coach_payment_settings (trainer_id, default_fee, due_day) values (tests.uid('p422_k3'), 100, 1);
insert into public.client_fees (trainer_id, client_id, start_month) select tests.uid('p422_k'), tests.uid('p422_c'), m2 from m;
insert into public.client_fees (trainer_id, client_id, amount, due_day, start_month) select tests.uid('p422_k'), tests.uid('p422_d'), 500, 15, m0 from m;
insert into public.client_fees (trainer_id, client_id, start_month) select tests.uid('p422_k'), tests.uid('p422_x'), m2 from m;
insert into public.client_fees (trainer_id, client_id, amount, start_month) select tests.uid('p422_r'), tests.uid('p422_c'), 50, m2 from m;
insert into public.client_fees (trainer_id, client_id, start_month) select tests.uid('p422_k2'), tests.uid('p422_c'), m2 from m;
insert into public.client_fees (trainer_id, client_id, start_month) select tests.uid('p422_k3'), tests.uid('p422_e'), m2 from m;
update public.profiles set is_trainer = false where id = tests.uid('p422_r');

create function tests.charge(p_coach text, p_client text, p_month date) returns uuid language sql security definer set search_path = '' as $$
  select id from public.client_charges
   where trainer_id = tests.uid(p_coach) and client_id = tests.uid(p_client) and kind = 'monthly' and month = p_month
$$;
create function tests.charges(p_coach text, p_client text) returns int language sql security definer set search_path = '' as $$
  select count(*)::int from public.client_charges where trainer_id = tests.uid(p_coach) and client_id = tests.uid(p_client)
$$;
create function tests.through(p_coach text, p_client text) returns date language sql security definer set search_path = '' as $$
  select charged_through from public.client_fees where trainer_id = tests.uid(p_coach) and client_id = tests.uid(p_client)
$$;
grant execute on all functions in schema tests to authenticated, anon;

-- Creating charges
select tests.act_as('p422_k');
select is(public.ensure_client_charges(current_date), 4, 'E1 the first run creates C''s three months and D''s one');
select is((select array_agg((month, amount, due_date)::text order by month) from public.client_charges where client_id = tests.uid('p422_c')),
  (select array[(m2, 1000.00, m2 + 27)::text, (m1, 1000.00, m1 + 27)::text, (m0, 1000.00, m0 + 27)::text] from m),
  'E2 C: one charge per month from the start month, at the default fee, due on the 28th');
select is((select (amount, due_date)::text from public.client_charges where client_id = tests.uid('p422_d')),
  (select (500.00, m0 + 14)::text from m), 'E3 D: the custom fee and due day');
select is(public.ensure_client_charges(current_date), 0, 'E4 running again creates nothing');
select is(tests.charges('p422_k', 'p422_c'), 3, 'E5 ... and C still has three charges');
select is(tests.through('p422_k', 'p422_c'), (select m0 from m), 'E6 C is charged through this month');
select is(tests.charges('p422_k', 'p422_x'), 0, 'E7 a client who left isn''t charged');
select is(tests.through('p422_k', 'p422_x'), (select m0 from m), 'E8 ... and those months pass uncharged');

-- A fee change applies to charges not created yet
update public.client_fees set amount = 1200 where client_id = tests.uid('p422_c');
select is(public.ensure_client_charges(current_date), 0, 'F1 changing the fee creates nothing new');
select is((select count(*)::int from public.client_charges where client_id = tests.uid('p422_c') and amount = 1000), 3,
  'F2 ... and existing charges keep their amount');

-- Charges are the coach's own, created only by the function
select is((select count(*)::int from public.client_charges), 4, 'R1 the coach sees their charges');
select throws_ok(format($$ insert into public.client_charges (trainer_id, client_id, amount, due_date, month) values (%L, %L, 1, current_date, %L) $$,
  tests.uid('p422_k'), tests.uid('p422_c'), (select m0 from m)), '42501', null, 'R2 the coach cannot insert a charge directly');
select throws_ok($$ update public.client_charges set amount = 1 $$, '42501', null, 'R3 ... nor change one');
select tests.act_as('p422_k2');
select is(public.ensure_client_charges(current_date), 0, 'R4 a coach with no default fee gets no charges for a default-amount fee');
select is((select count(*)::int from public.client_charges), 0, 'R5 another coach of the same client sees none of the first coach''s charges');
delete from public.client_charges;
select tests.act_as('p422_c');
select is((select count(*)::int from public.client_charges), 0, 'R6 the client sees none (until P42.5)');
select is(public.ensure_client_charges(current_date), 0, 'R7 a client creates nothing');
select tests.act_as('p422_r');
select is(public.ensure_client_charges(current_date), 0, 'R8 a coach without Trainer Mode creates nothing');
select tests.act_as_anon();
select throws_ok($$ select public.ensure_client_charges(current_date) $$, '42501', null, 'R9 anon cannot run it');
select throws_ok($$ select * from public.client_charges $$, '42501', null, 'R10 anon cannot read charges');
select throws_ok($$ select * from public.client_payments $$, '42501', null, 'R11 anon cannot read payments');
select tests.act_as_postgres();
select is(tests.charges('p422_k', 'p422_c'), 3, 'R12 nobody else removed the coach''s charges');

-- Payments
select tests.act_as('p422_k');
select lives_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on, method) values (%L, 400, current_date, 'transfer') $$,
  tests.charge('p422_k', 'p422_c', (select m2 from m))), 'P1 the coach records a partial payment');
select is((select (trainer_id, client_id, confirmed_at is not null)::text from public.client_payments),
  format('(%s,%s,t)', tests.uid('p422_k'), tests.uid('p422_c')), 'P2 it takes the coach and client from the charge, confirmed');
select lives_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on, method, note) values (%L, 600, current_date, 'cash', 'Rest in cash') $$,
  tests.charge('p422_k', 'p422_c', (select m2 from m))), 'P3 ... and the rest');
select throws_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on) values (%L, 1, current_date) $$,
  tests.charge('p422_k', 'p422_c', (select m2 from m))), '23514', 'Payment exceeds what is left on the charge', 'P4 never more than the charge');
select throws_ok($$ update public.client_payments set amount = 401 where amount = 400 $$, '23514', null, 'P5 an edit can''t go over it either');
select lives_ok($$ update public.client_payments set amount = 300, method = 'mercado_pago' where amount = 400 $$, 'P6 ... but can lower a payment');
select throws_ok(format($$ update public.client_payments set charge_id = %L where amount = 300 $$, tests.charge('p422_k', 'p422_c', (select m1 from m))),
  '42501', null, 'P7 a payment cannot move to another charge');
select throws_ok(format($$ insert into public.client_payments (charge_id, trainer_id, amount, paid_on) values (%L, %L, 1, current_date) $$,
  tests.charge('p422_k', 'p422_c', (select m1 from m)), tests.uid('p422_k2')), '42501', null, 'P8 the coach cannot pick trainer_id');
select throws_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on, confirmed_at) values (%L, 1, current_date, null) $$,
  tests.charge('p422_k', 'p422_c', (select m1 from m))), '42501', null, 'P9 ... nor confirmed_at');
select throws_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on, method) values (%L, 1, current_date, 'crypto') $$,
  tests.charge('p422_k', 'p422_c', (select m1 from m))), '23514', null, 'P10 an unknown method is refused');
select throws_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on) values (%L, 0, current_date) $$,
  tests.charge('p422_k', 'p422_c', (select m1 from m))), '23514', null, 'P11 a zero payment is refused');
select throws_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on, note) values (%L, 1, current_date, repeat('n', 501)) $$,
  tests.charge('p422_k', 'p422_c', (select m1 from m))), '23514', null, 'P12 a note over 500 characters is refused');

select tests.act_as('p422_k2');
select throws_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on) values (%L, 1, current_date) $$,
  tests.charge('p422_k', 'p422_c', (select m1 from m))), '42501', null, 'P13 another coach cannot pay into the first coach''s charge');
select is((select count(*)::int from public.client_payments), 0, 'P14 ... and sees none of their payments');
delete from public.client_payments;
select tests.act_as('p422_c');
select is((select count(*)::int from public.client_payments), 0, 'P15 the client sees none (until P42.5)');
select tests.act_as_postgres();
select is((select count(*)::int from public.client_payments), 2, 'P16 nobody else removed a payment');

-- Removing charges
select tests.act_as('p422_k');
select throws_ok(format($$ delete from public.client_charges where id = %L $$, tests.charge('p422_k', 'p422_c', (select m2 from m))),
  '23503', null, 'D1 a charge with payments cannot be removed');
select lives_ok(format($$ delete from public.client_charges where id = %L $$, tests.charge('p422_k', 'p422_c', (select m1 from m))),
  'D2 an unpaid charge can be removed');
select is(public.ensure_client_charges(current_date), 0, 'D3 ... and stays removed');

-- Pausing and resuming
update public.client_fees set paused = true where client_id = tests.uid('p422_c');
select is(public.ensure_client_charges(current_date), 0, 'W1 a paused fee creates nothing');
update public.client_fees set paused = false where client_id = tests.uid('p422_c');
select is(tests.through('p422_k', 'p422_c'), (select m1 from m), 'W2 resuming charges from this month on');
select is(public.ensure_client_charges(current_date), 0, 'W3 this month is already charged, so nothing new');

-- Moving the start month
update public.client_fees set start_month = (select m0 from m) where client_id = tests.uid('p422_c');
select ok(tests.charge('p422_k', 'p422_c', (select m2 from m)) is not null, 'W4 a later start month keeps a charge with payments');
update public.client_fees set start_month = (select m2 from m) where client_id = tests.uid('p422_c');
select is(tests.through('p422_k', 'p422_c'), null::date, 'W5 an earlier start month starts over');
select is(public.ensure_client_charges(current_date), 1, 'W6 ... and charges the removed month again');
select is((select amount from public.client_charges where id = tests.charge('p422_k', 'p422_c', (select m1 from m))), 1200.00,
  'W7 ... at today''s fee');
select lives_ok(format($$ delete from public.client_payments where charge_id = %L and amount = 300 $$, tests.charge('p422_k', 'p422_c', (select m2 from m))),
  'W9 the coach removes a payment');
update public.client_fees set start_month = (select m1 from m) where client_id = tests.uid('p422_c');
select ok(tests.charge('p422_k', 'p422_c', (select m2 from m)) is not null, 'W10 ... a charge that still has one payment stays');

-- After the client leaves: no new charges, but payments can still be recorded
select tests.act_as_postgres();
update public.trainer_clients set status = 'archived', ended_at = now() where trainer_id = tests.uid('p422_k') and client_id = tests.uid('p422_d');
select tests.act_as('p422_k');
select lives_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on) values (%L, 500, current_date) $$,
  tests.charge('p422_k', 'p422_d', (select m0 from m))), 'L1 a client who left can still be marked paid');

-- Next month, once its due date is within 7 days (K3: due on the 1st)
select tests.act_as('p422_k3');
select is(public.ensure_client_charges((select m2 + 24 from m)), 2, 'N1 on the 25th, the next month (due the 1st) is charged too');
select is((select array_agg(due_date order by month) from public.client_charges), (select array[m2, m1] from m),
  'N2 ... each due on the 1st');
select lives_ok($$ select public.ensure_client_charges(current_date + 400) $$, 'N3 a date far ahead is accepted...');
select ok((select max(c.month) from public.client_charges c) <= (select (m0 + interval '1 month')::date from m),
  'N4 ... but never charges past next month');

select * from finish();
rollback;
