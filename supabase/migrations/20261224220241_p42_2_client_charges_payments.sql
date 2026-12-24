-- P42.2: monthly charges, recording payments (Epic 42, client payments for coaches).
--
-- client_charges: what a client owes. Monthly charges are stored, so each keeps its month's fee
-- and due day; they're created only by ensure_client_charges(), idempotently. kind and
-- description are ready for P42.4's extra charges (no way to create those yet).
-- client_payments: what was paid against one charge (partial payments add up; never more than
-- the charge). A trigger fills trainer_id / client_id from the charge and refuses an overpayment;
-- confirmed_at is set by the database (P42.5 adds the client's unconfirmed "I paid").
--
-- client_fees.charged_through: the last month ensure_client_charges() has dealt with, so a month
-- is never charged twice and months that passed while the fee was paused, or the client had
-- left, stay uncharged. Resuming a paused fee charges from the current month. Moving the start
-- month earlier backfills; moving it later removes the unpaid monthly charges before it.
-- client_fees writes become column grants, so the app can't set charged_through.
--
-- Status (paid, due, overdue...) is computed in the app, never stored (ADR 45, ADR 58).
-- Expand-only: new tables, a new nullable column the P42.1 app never selects or writes, and the
-- columns it does write keep their grants, so cached apps keep working.
-- Rollback: supabase/rollbacks/p42_2_rollback.sql

alter table public.client_fees add column charged_through date;
alter table public.client_fees
  add constraint client_fees_charged_through_check check (charged_through is null or extract(day from charged_through) = 1);

revoke insert, update on table public.client_fees from authenticated;
grant insert (client_id, amount, due_day, start_month, paused) on table public.client_fees to authenticated;
-- client_id too: the app's upsert sets every column it sends (RLS still checks the client)
grant update (client_id, amount, due_day, start_month, paused) on table public.client_fees to authenticated;

create table public.client_charges (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'monthly',
  -- monthly: the month charged (the 1st)
  month date,
  -- extra (P42.4): what it's for
  description text,
  amount numeric(12, 2) not null,
  due_date date not null,
  created_at timestamp with time zone not null default now(),
  constraint client_charges_kind_check check (kind in ('monthly', 'extra')),
  constraint client_charges_kind_fields check (
    (kind = 'monthly' and month is not null and extract(day from month) = 1 and description is null)
    or (kind = 'extra' and month is null and description is not null)),
  constraint client_charges_description_length check (description is null or char_length(description) between 1 and 120),
  constraint client_charges_amount_check check (amount > 0),
  constraint client_charges_not_self check (trainer_id <> client_id)
);

create unique index client_charges_monthly_key on public.client_charges using btree (trainer_id, client_id, month)
  where kind = 'monthly';
create index idx_client_charges_client_id on public.client_charges using btree (client_id);

create table public.client_payments (
  id uuid primary key default gen_random_uuid(),
  -- NO ACTION: a charge with payments can't be deleted, but deleting an account removes both
  charge_id uuid not null references public.client_charges(id),
  trainer_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12, 2) not null,
  paid_on date not null,
  method text not null default 'transfer',
  note text,
  confirmed_at timestamp with time zone default now(),
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint client_payments_amount_check check (amount > 0),
  constraint client_payments_method_check check (method in ('transfer', 'cash', 'mercado_pago', 'other')),
  constraint client_payments_note_length check (note is null or char_length(note) between 1 and 500)
);

create index idx_client_payments_charge_id on public.client_payments using btree (charge_id);
create index idx_client_payments_trainer_id on public.client_payments using btree (trainer_id);
create index idx_client_payments_client_id on public.client_payments using btree (client_id);

create trigger client_payments_set_updated_at before update on public.client_payments
  for each row execute function private.set_updated_at();

-- A payment takes its coach and client from its charge, stays on that charge, and never takes
-- the confirmed total over the charge's amount. Runs before RLS checks the finished row.
create function private.guard_client_payment()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_charge public.client_charges;
  v_paid numeric;
begin
  if tg_op = 'UPDATE' and new.charge_id is distinct from old.charge_id then
    raise exception 'A payment stays on its charge' using errcode = '42501';
  end if;
  select * into v_charge from public.client_charges where id = new.charge_id for update;
  if not found then
    raise exception 'Charge not found' using errcode = 'P0002';
  end if;
  new.trainer_id := v_charge.trainer_id;
  new.client_id := v_charge.client_id;
  if new.confirmed_at is not null then
    select coalesce(sum(p.amount), 0) into v_paid
      from public.client_payments p
     where p.charge_id = new.charge_id and p.id <> new.id and p.confirmed_at is not null;
    if v_paid + new.amount > v_charge.amount then
      raise exception 'Payment exceeds what is left on the charge' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$function$;
revoke all on function private.guard_client_payment() from public, anon, authenticated;

create trigger client_payments_guard before insert or update on public.client_payments
  for each row execute function private.guard_client_payment();

-- Fee changes that move the charging window: resuming a paused fee charges from this month on;
-- an earlier start month backfills; a later one removes the unpaid monthly charges before it.
create function private.client_fee_window()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_previous date := (date_trunc('month', current_date) - interval '1 month')::date;
begin
  if old.paused and not new.paused then
    new.charged_through := case when new.start_month <= v_previous then v_previous end;
  end if;
  if new.start_month < old.start_month then
    new.charged_through := null;
  elsif new.start_month > old.start_month then
    delete from public.client_charges c
     where c.trainer_id = new.trainer_id and c.client_id = new.client_id
       and c.kind = 'monthly' and c.month < new.start_month
       and not exists (select 1 from public.client_payments p where p.charge_id = c.id);
  end if;
  return new;
end;
$function$;
revoke all on function private.client_fee_window() from public, anon, authenticated;

create trigger client_fees_window before update on public.client_fees
  for each row execute function private.client_fee_window();

-- Creates the caller's missing monthly charges, up to the month of p_today (the coach's local
-- date, at most a day ahead of the server's), plus next month once its due date is within 7 days.
-- Only for current clients with an active, unpaused fee and a known amount. Safe to call any time.
-- Returns how many charges it created. Coaches without Trainer Mode get 0.
create function public.ensure_client_charges(p_today date)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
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
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if not private.caller_is_trainer() then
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
     where f.trainer_id = v_uid
     order by f.client_id
       for update of f
  loop
    if v_fee.paused or not v_fee.active then
      -- These months pass uncharged
      update public.client_fees f
         set charged_through = v_month
       where f.trainer_id = v_uid and f.client_id = v_fee.client_id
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
    select v_uid, v_fee.client_id, 'monthly', m::date, v_amount, (m::date + (v_day - 1))
      from generate_series(v_from, v_target, interval '1 month') as m
    on conflict (trainer_id, client_id, month) where kind = 'monthly' do nothing;
    get diagnostics v_n = row_count;
    v_total := v_total + v_n;

    update public.client_fees f set charged_through = v_target
     where f.trainer_id = v_uid and f.client_id = v_fee.client_id;
  end loop;
  return v_total;
end;
$function$;

revoke all on function public.ensure_client_charges(date) from public, anon;
grant execute on function public.ensure_client_charges(date) to authenticated, service_role;

alter table public.client_charges enable row level security;
alter table public.client_payments enable row level security;

revoke all on table public.client_charges from public, anon, authenticated;
revoke all on table public.client_payments from public, anon, authenticated;
-- Charges: read and delete (an unpaid one); only ensure_client_charges creates them
grant select, delete on table public.client_charges to authenticated;
-- Payments: the coach writes amount, date, method and note; the rest comes from the charge
grant select, delete on table public.client_payments to authenticated;
grant insert (charge_id, amount, paid_on, method, note) on table public.client_payments to authenticated;
grant update (amount, paid_on, method, note) on table public.client_payments to authenticated;

create policy client_charges_select_own on public.client_charges
  for select to authenticated using (trainer_id = (select auth.uid()));
create policy client_charges_delete_own on public.client_charges
  for delete to authenticated using (trainer_id = (select auth.uid()));

create policy client_payments_select_own on public.client_payments
  for select to authenticated using (trainer_id = (select auth.uid()));
create policy client_payments_insert_own on public.client_payments
  for insert to authenticated with check (trainer_id = (select auth.uid()));
create policy client_payments_update_own on public.client_payments
  for update to authenticated using (trainer_id = (select auth.uid())) with check (trainer_id = (select auth.uid()));
create policy client_payments_delete_own on public.client_payments
  for delete to authenticated using (trainer_id = (select auth.uid()));
