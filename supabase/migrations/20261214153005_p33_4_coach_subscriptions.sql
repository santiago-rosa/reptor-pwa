-- P33.4: payment status, tracked by hand. One record per coach (plan, status, paid until, note),
-- set by the admin after a bank transfer or Mercado Pago payment. A provider integration can later
-- write the same record from a webhook.
--
-- Only the admin writes it, through admin_set_coach_subscription (SECURITY DEFINER, 42501 unless
-- private.is_admin()); there are no insert/update/delete privileges or policies. A coach can read
-- their own plan, status and paid-until date (one SELECT policy, column grants), never the
-- admin's note or who changed it. Nothing is enforced on expiry yet. New table and RPCs only:
-- expand-only.
-- Rollback: supabase/rollbacks/p33_4_rollback.sql

create table public.coach_subscriptions (
  coach_id uuid primary key references public.profiles(id) on delete cascade,
  plan text,
  status text not null default 'trial',
  paid_until date,
  note text,
  updated_at timestamp with time zone not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint coach_subscriptions_status_check check (status in ('trial', 'active', 'past_due', 'cancelled')),
  constraint coach_subscriptions_plan_length check (plan is null or char_length(plan) <= 60),
  constraint coach_subscriptions_note_length check (note is null or char_length(note) <= 500)
);

create index idx_coach_subscriptions_updated_by on public.coach_subscriptions using btree (updated_by);

alter table public.coach_subscriptions enable row level security;
revoke all on table public.coach_subscriptions from public, anon, authenticated;
grant select (coach_id, plan, status, paid_until) on public.coach_subscriptions to authenticated;

-- A coach reads their own record (not the note: no column privilege)
create policy coach_subscriptions_select_own on public.coach_subscriptions
  as permissive for select to authenticated
  using (coach_id = (select auth.uid()));

-- Every record, for the coaches table and the coach detail. Small: one row per paying coach.
create function public.admin_list_coach_subscriptions()
 returns table(
   coach_id uuid,
   plan text,
   status text,
   paid_until date,
   note text,
   updated_at timestamp with time zone
 )
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select s.coach_id, s.plan, s.status, s.paid_until, s.note, s.updated_at
  from public.coach_subscriptions s;
end;
$function$;

revoke all on function public.admin_list_coach_subscriptions() from public, anon;
grant execute on function public.admin_list_coach_subscriptions() to authenticated, service_role;

-- Create or replace a coach's record. Blank plan or note is stored as null.
create function public.admin_set_coach_subscription(
  p_coach_id uuid,
  p_plan text,
  p_status text,
  p_paid_until date,
  p_note text
)
 returns table(
   coach_id uuid,
   plan text,
   status text,
   paid_until date,
   note text,
   updated_at timestamp with time zone
 )
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_coach_id) then
    raise exception 'Coach not found' using errcode = 'P0002';
  end if;
  return query
  insert into public.coach_subscriptions as s (coach_id, plan, status, paid_until, note, updated_at, updated_by)
  values (p_coach_id, nullif(btrim(p_plan), ''), p_status, p_paid_until, nullif(btrim(p_note), ''), now(), (select auth.uid()))
  on conflict on constraint coach_subscriptions_pkey do update
    set plan = excluded.plan,
        status = excluded.status,
        paid_until = excluded.paid_until,
        note = excluded.note,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by
  returning s.coach_id, s.plan, s.status, s.paid_until, s.note, s.updated_at;
end;
$function$;

revoke all on function public.admin_set_coach_subscription(uuid, text, text, date, text) from public, anon;
grant execute on function public.admin_set_coach_subscription(uuid, text, text, date, text) to authenticated, service_role;
