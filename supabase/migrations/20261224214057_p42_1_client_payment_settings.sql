-- P42.1: payment settings and client fees (Epic 42, client payments for coaches).
--
-- Two new tables, private to the coach who owns the row:
--   * coach_payment_settings: one row per coach (currency, how to pay them, default fee, due day,
--     grace days);
--   * client_fees: one row per coach and client (custom amount or the default, custom due day or
--     the default, start month, paused).
-- trainer_id defaults to auth.uid() and the policies require it, so the app never sends it.
-- A fee is written only for a current client (private.is_active_trainer_of, which also requires
-- Trainer Mode); it stays readable and removable after the client leaves, for the history.
-- Nobody else reads either table: not the client (P42.5 adds their read), not other coaches,
-- not the admin.
--
-- Expand-only: new tables, nothing existing changes, so cached apps keep working.
-- Rollback: supabase/rollbacks/p42_1_rollback.sql

create table public.coach_payment_settings (
  trainer_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  currency text not null default 'ARS',
  payment_alias text,
  payment_holder text,
  payment_instructions text,
  default_fee numeric(12, 2),
  due_day smallint not null default 10,
  grace_days smallint not null default 5,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint coach_payment_settings_currency_check check (currency ~ '^[A-Z]{3}$'),
  constraint coach_payment_settings_alias_length check (payment_alias is null or char_length(payment_alias) between 1 and 60),
  constraint coach_payment_settings_holder_length check (payment_holder is null or char_length(payment_holder) between 1 and 100),
  constraint coach_payment_settings_instructions_length check (payment_instructions is null or char_length(payment_instructions) between 1 and 300),
  constraint coach_payment_settings_default_fee_check check (default_fee is null or default_fee > 0),
  constraint coach_payment_settings_due_day_check check (due_day between 1 and 28),
  constraint coach_payment_settings_grace_days_check check (grace_days between 0 and 28)
);

create table public.client_fees (
  trainer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  -- null: the coach's default fee
  amount numeric(12, 2),
  -- null: the coach's default due day
  due_day smallint,
  start_month date not null,
  paused boolean not null default false,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint client_fees_pkey primary key (trainer_id, client_id),
  constraint client_fees_not_self check (trainer_id <> client_id),
  constraint client_fees_amount_check check (amount is null or amount > 0),
  constraint client_fees_due_day_check check (due_day is null or due_day between 1 and 28),
  constraint client_fees_start_month_check check (extract(day from start_month) = 1)
);

create index idx_client_fees_client_id on public.client_fees using btree (client_id);

create trigger coach_payment_settings_set_updated_at before update on public.coach_payment_settings
  for each row execute function private.set_updated_at();
create trigger client_fees_set_updated_at before update on public.client_fees
  for each row execute function private.set_updated_at();

alter table public.coach_payment_settings enable row level security;
alter table public.client_fees enable row level security;

revoke all on table public.coach_payment_settings from public, anon, authenticated;
revoke all on table public.client_fees from public, anon, authenticated;
grant select, insert, update, delete on table public.coach_payment_settings to authenticated;
grant select, insert, update, delete on table public.client_fees to authenticated;

-- Settings: the coach's own row only
create policy coach_payment_settings_select_own on public.coach_payment_settings
  for select to authenticated using (trainer_id = (select auth.uid()));
create policy coach_payment_settings_insert_own on public.coach_payment_settings
  for insert to authenticated with check (trainer_id = (select auth.uid()));
create policy coach_payment_settings_update_own on public.coach_payment_settings
  for update to authenticated using (trainer_id = (select auth.uid())) with check (trainer_id = (select auth.uid()));
create policy coach_payment_settings_delete_own on public.coach_payment_settings
  for delete to authenticated using (trainer_id = (select auth.uid()));

-- Fees: the coach reads and removes their own, and writes them for current clients only
create policy client_fees_select_own on public.client_fees
  for select to authenticated using (trainer_id = (select auth.uid()));
create policy client_fees_insert_active_client on public.client_fees
  for insert to authenticated
  with check (trainer_id = (select auth.uid()) and private.is_active_trainer_of(client_id));
create policy client_fees_update_active_client on public.client_fees
  for update to authenticated
  using (trainer_id = (select auth.uid()))
  with check (trainer_id = (select auth.uid()) and private.is_active_trainer_of(client_id));
create policy client_fees_delete_own on public.client_fees
  for delete to authenticated using (trainer_id = (select auth.uid()));
