-- P42.5: the client's "Pay now" and "I paid".
-- * Charge creation moves into private.ensure_charges(coach, today, client), so the client's view
--   creates their own missing charges too (the coach may not have opened payments this month).
--   public.ensure_client_charges keeps its signature and behaviour.
-- * client_payment_claims: a client's "I paid" on one of their open charges (one row per charge:
--   pending, or rejected by the coach). Claims live apart from client_payments so an app that
--   doesn't know them (a cached PWA) never counts a claim as money received. The coach confirms a
--   claim (it becomes a payment, the overpayment guard applies) or rejects it. A payment that
--   settles the charge clears its claim.
-- * my_open_charges(p_today): the client's only way into their charges: what's open or upcoming,
--   what's paid, their claim, and the coach's payment details. Never the coach's payment notes
--   (client_payments stays private to the coach).

-- Charge creation for one coach, optionally one client (the body of P42.2's ensure_client_charges)
create function private.ensure_charges(p_trainer uuid, p_today date, p_client uuid default null)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_today date;
  v_month date;
  v_target date;
  v_from date;
  v_amount numeric;
  v_day int;
  v_fee record;
  v_n int;
  v_total int := 0;
begin
  if not coalesce((select p.is_trainer from public.profiles p where p.id = p_trainer), false) then
    return 0;
  end if;
  v_today := least(coalesce(p_today, current_date), current_date + 1);
  v_month := date_trunc('month', v_today)::date;

  for v_fee in
    select f.client_id, f.amount, f.due_day, f.start_month, f.paused, f.charged_through,
           s.default_fee, s.due_day as default_due_day,
           exists (select 1 from public.trainer_clients tc
                    where tc.trainer_id = f.trainer_id and tc.client_id = f.client_id and tc.status = 'active') as active
      from public.client_fees f
      left join public.coach_payment_settings s on s.trainer_id = f.trainer_id
     where f.trainer_id = p_trainer
       and (p_client is null or f.client_id = p_client)
     order by f.client_id
       for update of f
  loop
    if v_fee.paused or not v_fee.active then
      -- These months pass uncharged
      update public.client_fees f
         set charged_through = v_month
       where f.trainer_id = p_trainer and f.client_id = v_fee.client_id
         and f.start_month <= v_month
         and (f.charged_through is null or f.charged_through < v_month);
      continue;
    end if;
    v_amount := coalesce(v_fee.amount, v_fee.default_fee);
    if v_amount is null then
      continue;
    end if;
    v_day := coalesce(v_fee.due_day, v_fee.default_due_day, 10);
    v_target := v_month;
    if ((v_month + interval '1 month')::date + (v_day - 1)) - 7 <= v_today then
      v_target := (v_month + interval '1 month')::date;
    end if;
    v_from := greatest(v_fee.start_month, coalesce((v_fee.charged_through + interval '1 month')::date, v_fee.start_month));
    if v_from > v_target then
      continue;
    end if;

    insert into public.client_charges (trainer_id, client_id, kind, month, amount, due_date)
    select p_trainer, v_fee.client_id, 'monthly', m::date, v_amount, (m::date + (v_day - 1))
      from generate_series(v_from, v_target, interval '1 month') as m
    on conflict (trainer_id, client_id, month) where kind = 'monthly' do nothing;
    get diagnostics v_n = row_count;
    v_total := v_total + v_n;

    update public.client_fees f set charged_through = v_target
     where f.trainer_id = p_trainer and f.client_id = v_fee.client_id;
  end loop;
  return v_total;
end;
$function$;
revoke all on function private.ensure_charges(uuid, date, uuid) from public, anon, authenticated;

create or replace function public.ensure_client_charges(p_today date)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  return private.ensure_charges(v_uid, p_today);
end;
$function$;

create table public.client_payment_claims (
  id uuid primary key default gen_random_uuid(),
  charge_id uuid not null references public.client_charges(id) on delete cascade,
  trainer_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12, 2) not null,
  paid_on date not null,
  -- The client's note to the coach
  note text,
  status text not null default 'pending',
  created_at timestamp with time zone not null default now(),
  decided_at timestamp with time zone,
  constraint client_payment_claims_charge_key unique (charge_id),
  constraint client_payment_claims_amount_check check (amount > 0),
  constraint client_payment_claims_note_length check (note is null or char_length(note) between 1 and 300),
  constraint client_payment_claims_status_check check (status in ('pending', 'rejected'))
);
create index idx_client_payment_claims_trainer_id on public.client_payment_claims using btree (trainer_id);
create index idx_client_payment_claims_client_id on public.client_payment_claims using btree (client_id);

alter table public.client_payment_claims enable row level security;
revoke all on table public.client_payment_claims from public, anon, authenticated;
-- Read by the coach and the client; written only through the functions below; the client may
-- withdraw their own claim
grant select, delete on table public.client_payment_claims to authenticated;

create policy client_payment_claims_select_party on public.client_payment_claims
  for select to authenticated
  using (trainer_id = (select auth.uid()) or client_id = (select auth.uid()));
create policy client_payment_claims_delete_client on public.client_payment_claims
  for delete to authenticated
  using (client_id = (select auth.uid()));

-- What's still owed on a charge: its amount minus the payments received
create function private.charge_left(p_charge uuid)
 returns numeric
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select c.amount - coalesce((select sum(p.amount) from public.client_payments p
                               where p.charge_id = c.id and p.confirmed_at is not null), 0)
    from public.client_charges c where c.id = p_charge;
$function$;
revoke all on function private.charge_left(uuid) from public, anon, authenticated;

-- The client says they paid (part of) one of their charges. A new claim replaces the last one.
create function public.claim_payment(p_charge uuid, p_amount numeric, p_paid_on date, p_note text)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_charge public.client_charges;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_charge from public.client_charges c where c.id = p_charge and c.client_id = v_uid for update;
  if not found then
    raise exception 'Charge not found' using errcode = 'P0002';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'The amount must be positive' using errcode = '23514';
  end if;
  if p_amount > private.charge_left(p_charge) then
    raise exception 'Payment exceeds what is left on the charge' using errcode = '23514';
  end if;
  if p_paid_on is null or p_paid_on > current_date + 1 then
    raise exception 'Pick the day it was paid' using errcode = '22023';
  end if;

  insert into public.client_payment_claims (charge_id, trainer_id, client_id, amount, paid_on, note)
  values (p_charge, v_charge.trainer_id, v_uid, p_amount, p_paid_on, nullif(btrim(p_note), ''))
  on conflict (charge_id) do update
     set amount = excluded.amount, paid_on = excluded.paid_on, note = excluded.note,
         status = 'pending', created_at = now(), decided_at = null
  returning id into v_id;
  return v_id;
end;
$function$;
revoke all on function public.claim_payment(uuid, numeric, date, text) from public, anon;
grant execute on function public.claim_payment(uuid, numeric, date, text) to authenticated, service_role;

-- The coach confirms a pending claim (it becomes a transfer payment with the client's note) or
-- rejects it. Returns the new payment's id, or null when rejected.
create function public.decide_payment_claim(p_claim uuid, p_confirm boolean)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_claim public.client_payment_claims;
  v_payment uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_claim from public.client_payment_claims k
   where k.id = p_claim and k.trainer_id = v_uid and k.status = 'pending' for update;
  if not found then
    raise exception 'Claim not found' using errcode = 'P0002';
  end if;
  if not coalesce(p_confirm, false) then
    update public.client_payment_claims set status = 'rejected', decided_at = now() where id = p_claim;
    return null;
  end if;
  -- The payment guard fills coach and client and refuses more than what's left
  insert into public.client_payments (charge_id, trainer_id, client_id, amount, paid_on, method, note)
  values (v_claim.charge_id, v_uid, v_claim.client_id, v_claim.amount, v_claim.paid_on, 'transfer', v_claim.note)
  returning id into v_payment;
  delete from public.client_payment_claims where id = p_claim;
  return v_payment;
end;
$function$;
revoke all on function public.decide_payment_claim(uuid, boolean) from public, anon;
grant execute on function public.decide_payment_claim(uuid, boolean) to authenticated, service_role;

-- A payment that settles its charge clears the charge's claim: there's nothing left to confirm
create function private.settle_payment_claims()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if private.charge_left(new.charge_id) <= 0 then
    delete from public.client_payment_claims where charge_id = new.charge_id;
  end if;
  return null;
end;
$function$;
revoke all on function private.settle_payment_claims() from public, anon, authenticated;

create trigger client_payments_settle_claims after insert or update on public.client_payments
  for each row execute function private.settle_payment_claims();

-- The client's open and upcoming charges, one row each, with the coach's payment details and the
-- client's claim. Creates the client's missing charges first (p_today: the client's local date).
create function public.my_open_charges(p_today date)
 returns table (
   charge_id uuid,
   trainer_id uuid,
   coach_name text,
   kind text,
   month date,
   description text,
   amount numeric,
   due_date date,
   paid numeric,
   currency text,
   payment_alias text,
   payment_holder text,
   payment_instructions text,
   grace_days integer,
   claim_id uuid,
   claim_amount numeric,
   claim_paid_on date,
   claim_note text,
   claim_status text
 )
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_coach uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  for v_coach in select f.trainer_id from public.client_fees f where f.client_id = v_uid order by f.trainer_id loop
    perform private.ensure_charges(v_coach, p_today, v_uid);
  end loop;

  return query
  select c.id, c.trainer_id, pr.full_name, c.kind, c.month, c.description, c.amount, c.due_date,
         c.amount - private.charge_left(c.id),
         coalesce(s.currency, 'ARS'), s.payment_alias, s.payment_holder, s.payment_instructions, coalesce(s.grace_days, 5),
         k.id, k.amount, k.paid_on, k.note, k.status
    from public.client_charges c
    left join public.profiles pr on pr.id = c.trainer_id
    left join public.coach_payment_settings s on s.trainer_id = c.trainer_id
    left join public.client_payment_claims k on k.charge_id = c.id
   where c.client_id = v_uid
     and private.charge_left(c.id) > 0
   order by c.due_date, c.month nulls last;
end;
$function$;
revoke all on function public.my_open_charges(date) from public, anon;
grant execute on function public.my_open_charges(date) to authenticated, service_role;
