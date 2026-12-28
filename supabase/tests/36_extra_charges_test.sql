-- P42.4: extra charges. A coach adds a one-off charge to a current client only; it takes the
-- coach from the session, is paid like a month, and can be removed only while unpaid. Monthly
-- charges still come only from ensure_client_charges().
-- Actors: coach K with client C and X who left; coach K2 with client D only; R, a coach whose
-- Trainer Mode was revoked, also coaching C; S, a stranger.
begin;
\ir _helpers.psql

select plan(20);

select tests.create_user('p424_k', true);
select tests.create_user('p424_k2', true);
select tests.create_user('p424_r', true);
select tests.create_user('p424_c');
select tests.create_user('p424_x');
select tests.create_user('p424_d');
select tests.create_user('p424_s');
select tests.make_link('p424_k', 'p424_c');
select tests.make_link('p424_k', 'p424_x', 'archived');
select tests.make_link('p424_k2', 'p424_d');
select tests.make_link('p424_r', 'p424_c');
update public.profiles set is_trainer = false where id = tests.uid('p424_r');

create function tests.extra(p_description text) returns uuid language sql security definer set search_path = '' as $$
  select id from public.client_charges where kind = 'extra' and description = p_description
$$;
create function tests.extras() returns int language sql security definer set search_path = '' as $$
  select count(*)::int from public.client_charges where kind = 'extra'
$$;
grant execute on all functions in schema tests to authenticated, anon;

-- Adding
select tests.act_as('p424_k');
select lives_ok(format($$ insert into public.client_charges (client_id, kind, description, amount, due_date)
  values (%L, 'extra', 'Extra session', 300, current_date + 3) $$, tests.uid('p424_c')), 'A1 a coach adds an extra charge for a current client');
select is((select trainer_id from public.client_charges where id = tests.extra('Extra session')), tests.uid('p424_k'),
  'A2 ... it belongs to the coach without sending trainer_id');
select is((select month from public.client_charges where id = tests.extra('Extra session')), null::date, 'A3 ... with no month');
select throws_ok(format($$ insert into public.client_charges (client_id, kind, month, amount, due_date)
  values (%L, 'monthly', date_trunc('month', current_date)::date, 100, current_date) $$, tests.uid('p424_c')),
  '42501', null, 'A4 a coach can''t add a monthly charge');
select throws_ok(format($$ insert into public.client_charges (client_id, description, amount, due_date)
  values (%L, 'No kind', 100, current_date) $$, tests.uid('p424_c')),
  '42501', null, 'A5 ... nor one without a kind (it would be monthly)');
select throws_ok(format($$ insert into public.client_charges (client_id, kind, description, amount, due_date)
  values (%L, 'extra', 'Late fee', 100, current_date) $$, tests.uid('p424_x')),
  '42501', null, 'A6 a client who left can''t get a new charge');
select throws_ok(format($$ insert into public.client_charges (client_id, kind, description, amount, due_date)
  values (%L, 'extra', 'Not mine', 100, current_date) $$, tests.uid('p424_d')),
  '42501', null, 'A7 nor someone who isn''t the coach''s client');
select throws_ok(format($$ insert into public.client_charges (trainer_id, client_id, kind, description, amount, due_date)
  values (%L, %L, 'extra', 'For K2', 100, current_date) $$, tests.uid('p424_k2'), tests.uid('p424_c')),
  '42501', null, 'A8 trainer_id can''t be sent');
select throws_ok(format($$ insert into public.client_charges (client_id, kind, amount, due_date)
  values (%L, 'extra', 100, current_date) $$, tests.uid('p424_c')),
  '23514', null, 'A9 an extra charge needs a description');
select throws_ok(format($$ insert into public.client_charges (client_id, kind, description, amount, due_date)
  values (%L, 'extra', repeat('x', 121), 100, current_date) $$, tests.uid('p424_c')),
  '23514', null, 'A10 ... of at most 120 characters');
select throws_ok(format($$ insert into public.client_charges (client_id, kind, description, amount, due_date)
  values (%L, 'extra', 'Free', 0, current_date) $$, tests.uid('p424_c')),
  '23514', null, 'A11 ... and a positive amount');

select tests.act_as('p424_r');
select throws_ok(format($$ insert into public.client_charges (client_id, kind, description, amount, due_date)
  values (%L, 'extra', 'Revoked', 100, current_date) $$, tests.uid('p424_c')),
  '42501', null, 'A12 a coach without Trainer Mode can''t add one');
select tests.act_as('p424_c');
select throws_ok(format($$ insert into public.client_charges (client_id, kind, description, amount, due_date)
  values (%L, 'extra', 'Self', 100, current_date) $$, tests.uid('p424_c')),
  '42501', null, 'A13 a client can''t add a charge');

-- Who sees it
select is((select count(*)::int from public.client_charges), 0, 'V1 the client doesn''t see it (until P42.5)');
select tests.act_as('p424_k2');
select is((select count(*)::int from public.client_charges), 0, 'V2 another coach doesn''t see it');
select tests.act_as('p424_s');
select is((select count(*)::int from public.client_charges), 0, 'V3 nor a stranger');

-- Paid like a month; removed only while unpaid
select tests.act_as('p424_k');
select lives_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on) values (%L, 100, current_date) $$,
  tests.extra('Extra session')), 'P1 a partial payment on an extra charge');
select throws_ok(format($$ insert into public.client_payments (charge_id, amount, paid_on) values (%L, 201, current_date) $$,
  tests.extra('Extra session')), '23514', null, 'P2 ... and never more than what''s left');
select throws_ok(format($$ delete from public.client_charges where id = %L $$, tests.extra('Extra session')),
  '23503', null, 'P3 an extra charge with payments can''t be removed');
insert into public.client_charges (client_id, kind, description, amount, due_date)
  values (tests.uid('p424_c'), 'extra', 'Unpaid', 50, current_date);
delete from public.client_charges where id = tests.extra('Unpaid');
select is(tests.extras(), 1, 'P4 an unpaid one can');

select * from finish();
rollback;
