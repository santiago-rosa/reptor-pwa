-- P42.5: the client's view of what they owe, and "I paid" claims. The client reaches their
-- charges only through my_open_charges (never the coach's payment notes); claims are made on the
-- client's own open charges, read by both sides, confirmed or rejected only by the coach.
-- Actors: coach K (alias set, default fee 1000) with client C and D; coach K2 (no settings) also
-- coaching C; S, a stranger.
begin;
\ir _helpers.psql

select plan(37);

select tests.create_user('p425_k', true);
select tests.create_user('p425_k2', true);
select tests.create_user('p425_c');
select tests.create_user('p425_d');
select tests.create_user('p425_s');
select tests.make_link('p425_k', 'p425_c');
select tests.make_link('p425_k', 'p425_d');
select tests.make_link('p425_k2', 'p425_c');
update public.profiles set full_name = 'Coach K' where id = tests.uid('p425_k');

insert into public.coach_payment_settings (trainer_id, default_fee, due_day, payment_alias, payment_holder, payment_instructions)
  values (tests.uid('p425_k'), 1000, 28, 'coach.k.mp', 'K Holder', 'Cash works too');
insert into public.client_fees (trainer_id, client_id, start_month)
  values (tests.uid('p425_k'), tests.uid('p425_c'), date_trunc('month', current_date)::date),
         (tests.uid('p425_k'), tests.uid('p425_d'), date_trunc('month', current_date)::date),
         (tests.uid('p425_k2'), tests.uid('p425_c'), date_trunc('month', current_date)::date);
-- K2 has no default fee: no charges until they set an amount; give C an extra charge from K2
insert into public.client_charges (trainer_id, client_id, kind, description, amount, due_date)
  values (tests.uid('p425_k2'), tests.uid('p425_c'), 'extra', 'K2 session', 200, current_date + 30);

create function tests.k_charge(p_client text) returns uuid language sql security definer set search_path = '' as $$
  select id from public.client_charges where trainer_id = tests.uid('p425_k') and client_id = tests.uid(p_client) and kind = 'monthly'
$$;
create function tests.claims() returns int language sql security definer set search_path = '' as $$
  select count(*)::int from public.client_payment_claims
$$;
grant execute on all functions in schema tests to authenticated, anon;

-- The client's view creates their charges and shows only theirs
select tests.act_as('p425_c');
select is((select count(*)::int from public.my_open_charges(current_date)), 2, 'V1 the client sees K''s month (created now) and K2''s extra');
select is((select count(*)::int from public.client_charges where trainer_id = tests.uid('p425_k')), 0,
  'V2 ... yet still can''t read the charges table');
select ok(tests.k_charge('p425_d') is null, 'V3 opening the client''s view doesn''t charge other clients');
select results_eq(
  $$ select coach_name, amount, paid, currency, payment_alias, payment_holder, payment_instructions, grace_days
       from public.my_open_charges(current_date) where kind = 'monthly' $$,
  $$ values ('Coach K'::text, 1000.00::numeric, 0::numeric, 'ARS'::text, 'coach.k.mp'::text, 'K Holder'::text, 'Cash works too'::text, 5) $$,
  'V4 ... with K''s payment details');
select results_eq(
  $$ select currency, payment_alias, grace_days from public.my_open_charges(current_date) where kind = 'extra' $$,
  $$ values ('ARS'::text, null::text, 5) $$,
  'V5 a coach without settings: defaults and no details');
select tests.act_as('p425_d');
select is((select count(*)::int from public.my_open_charges(current_date)), 1, 'V6 D sees only their own charge');
select tests.act_as('p425_s');
select is((select count(*)::int from public.my_open_charges(current_date)), 0, 'V7 a stranger sees nothing');

-- Claims: only on one's own open charge, never more than what's left
select tests.act_as('p425_c');
select throws_ok(format($$ select public.claim_payment(%L, 100, current_date, null) $$, tests.k_charge('p425_d')),
  'P0002', null, 'C1 a client can''t claim on someone else''s charge');
select throws_ok(format($$ select public.claim_payment(%L, 1001, current_date, null) $$, tests.k_charge('p425_c')),
  '23514', 'Payment exceeds what is left on the charge', 'C2 ... nor more than what''s left');
select throws_ok(format($$ select public.claim_payment(%L, 0, current_date, null) $$, tests.k_charge('p425_c')),
  '23514', null, 'C3 ... nor zero');
select throws_ok(format($$ select public.claim_payment(%L, 100, current_date + 5, null) $$, tests.k_charge('p425_c')),
  '22023', null, 'C4 ... nor paid in the future');
select lives_ok(format($$ select public.claim_payment(%L, 400, current_date, '  Sent from my bank  ') $$, tests.k_charge('p425_c')),
  'C5 the client claims part of their charge');
select results_eq($$ select claim_amount, claim_note, claim_status from public.my_open_charges(current_date) where kind = 'monthly' $$,
  $$ values (400.00::numeric, 'Sent from my bank'::text, 'pending'::text) $$, 'C6 ... and sees it pending');
select lives_ok(format($$ select public.claim_payment(%L, 500, current_date, null) $$, tests.k_charge('p425_c')),
  'C7 a new claim replaces it');
select is(tests.claims(), 1, 'C8 ... one claim per charge');
select throws_ok($$ insert into public.client_payment_claims (charge_id, trainer_id, client_id, amount, paid_on)
  values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 1, current_date) $$, '42501', null,
  'C9 claims can''t be written directly');
select throws_ok(format($$ update public.client_payment_claims set status = 'pending' where charge_id = %L $$, tests.k_charge('p425_c')),
  '42501', null, 'C10 ... nor changed');
select throws_ok(format($$ select public.decide_payment_claim((select id from public.client_payment_claims where charge_id = %L), true) $$,
  tests.k_charge('p425_c')), 'P0002', null, 'C11 the client can''t confirm their own claim');
select throws_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on) values (%L, 1000, current_date) $$,
  tests.k_charge('p425_c')), '42501', null, 'C12 ... nor record a payment');

-- Who reads a claim
select is((select count(*)::int from public.client_payment_claims), 1, 'R1 the client reads their claim');
select tests.act_as('p425_k');
select is((select count(*)::int from public.client_payment_claims), 1, 'R2 the coach reads it');
select tests.act_as('p425_k2');
select is((select count(*)::int from public.client_payment_claims), 0, 'R3 another coach of the client doesn''t');
select throws_ok(format($$ select public.decide_payment_claim((select k.id from public.client_payment_claims k), true) $$),
  'P0002', null, 'R4 ... nor can decide it');
select tests.act_as('p425_s');
select is((select count(*)::int from public.client_payment_claims), 0, 'R5 nor a stranger');

-- The coach rejects, then confirms
select tests.act_as('p425_k');
select is(public.decide_payment_claim((select id from public.client_payment_claims), false), null::uuid, 'D1 the coach rejects the claim');
select tests.act_as('p425_c');
select results_eq($$ select claim_status, paid from public.my_open_charges(current_date) where kind = 'monthly' $$,
  $$ values ('rejected'::text, 0::numeric) $$, 'D2 the client sees it rejected, nothing paid');
select lives_ok(format($$ select public.claim_payment(%L, 500, current_date, 'Again') $$, tests.k_charge('p425_c')),
  'D3 the client claims again');
select tests.act_as('p425_k');
select isnt(public.decide_payment_claim((select id from public.client_payment_claims), true), null::uuid, 'D4 the coach confirms it');
select results_eq(format($$ select amount, method, note, client_id from public.client_payments where charge_id = %L $$, tests.k_charge('p425_c')),
  format($$ values (500.00::numeric, 'transfer'::text, 'Again'::text, %L::uuid) $$, tests.uid('p425_c')),
  'D5 ... it became a transfer payment with the client''s note');
select is(tests.claims(), 0, 'D6 ... and the claim is gone');
select tests.act_as('p425_c');
select results_eq($$ select paid, claim_id from public.my_open_charges(current_date) where kind = 'monthly' $$,
  $$ values (500.00::numeric, null::uuid) $$, 'D7 the client sees it partly paid');
select is((select count(*)::int from public.client_payments), 0, 'D8 ... without reading the coach''s payments');

-- Withdrawing, and a payment that settles the charge clears the claim
select lives_ok(format($$ select public.claim_payment(%L, 100, current_date, null) $$, tests.k_charge('p425_c')), 'W1 a new claim');
delete from public.client_payment_claims;
select is(tests.claims(), 0, 'W2 the client withdraws it');
select lives_ok(format($$ select public.claim_payment(%L, 500, current_date, null) $$, tests.k_charge('p425_c')), 'W3 another claim');
select tests.act_as('p425_k');
insert into public.client_payments (charge_id, amount, paid_on, method) values (tests.k_charge('p425_c'), 500, current_date, 'cash');
select is(tests.claims(), 0, 'W4 the coach records the rest in cash: the claim is cleared');
select tests.act_as('p425_c');
select is((select count(*)::int from public.my_open_charges(current_date) where kind = 'monthly'), 0, 'W5 ... and the paid month leaves the client''s view');

select * from finish();
rollback;
