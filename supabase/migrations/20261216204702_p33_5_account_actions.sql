-- P33.5: the admin can revoke (and restore) a coach's Trainer Mode, and block (and unblock) an
-- account. Every action is recorded in admin_actions.
--
-- Revoking is a pause, not a disconnect. The coach-side access helpers now also require the caller
-- to have Trainer Mode on, so a revoked coach reads and writes nothing of their clients' data
-- (plans, routines, workouts, notes, feedback, custom exercises, coaching RPCs), even through the
-- API. Links stay as they are: the clients keep the coach's plans (is_active_link is unchanged),
-- and restoring Trainer Mode brings everything back. A revoked coach's invites can't be accepted.
--
-- Blocking sets auth.users.banned_until (Supabase Auth refuses sign-in and token refresh for a
-- banned user) and ends their sessions. An access token already issued stays valid until it
-- expires (jwt_expiry, 1 hour). Admins can't be blocked. Data is kept; unblocking restores access.
--
-- Expand-only for the app in production: the changed functions keep their signatures, except
-- admin_list_coaches / admin_get_coach, which gain columns (only admin mode reads them, by name).
-- Rollback: supabase/rollbacks/p33_5_rollback.sql

-- A revoked coach is remembered on their request row, so they still show in the admin's list
alter table public.coach_access_requests drop constraint coach_access_requests_status_check;
alter table public.coach_access_requests add constraint coach_access_requests_status_check
  check (status in ('pending', 'approved', 'declined', 'revoked'));

create table public.admin_actions (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users(id) on delete set null,
  -- No foreign key: the record outlives the account
  target_id uuid not null,
  action text not null,
  created_at timestamp with time zone not null default now(),
  constraint admin_actions_action_check check (action in ('revoke_trainer', 'restore_trainer', 'block', 'unblock'))
);
create index idx_admin_actions_admin_id on public.admin_actions using btree (admin_id);
create index idx_admin_actions_target_id on public.admin_actions using btree (target_id, created_at desc);
alter table public.admin_actions enable row level security;
revoke all on table public.admin_actions from public, anon, authenticated;

-- The caller has Trainer Mode on. Every coach-side helper below starts with it.
create function private.caller_is_trainer()
 returns boolean
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select coalesce((select p.is_trainer from public.profiles p where p.id = (select auth.uid())), false);
$function$;
-- Only called from the SECURITY DEFINER helpers below, never by a role directly
revoke all on function private.caller_is_trainer() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION private.is_active_trainer_of(p_client uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.caller_is_trainer() and exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and tc.status = 'active'
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_linked_trainer_of(p_client uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.caller_is_trainer() and exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and tc.status in ('active', 'archived')
  );
$function$;

CREATE OR REPLACE FUNCTION private.can_trainer_read_session(p_client uuid, p_started_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.caller_is_trainer() and exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and (
         tc.status = 'active'
         or (tc.status = 'archived' and tc.ended_at is not null and p_started_at < tc.ended_at)
       )
  );
$function$;

-- Unchanged from the baseline except one check: a revoked coach's invite is no longer valid
CREATE OR REPLACE FUNCTION public.accept_trainer_invite(p_invite_id uuid DEFAULT NULL::uuid, p_code text DEFAULT NULL::text)
 RETURNS public.trainer_clients
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
  v_invite public.trainer_clients;
  v_existing public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if (p_invite_id is null) = (p_code is null) then
    raise exception 'Provide either an invite id or a code' using errcode = '22023';
  end if;

  if p_code is not null then
    select * into v_invite from public.trainer_clients
     where invite_code = upper(trim(p_code)) for update;
  else
    select * into v_invite from public.trainer_clients
     where id = p_invite_id for update;
  end if;

  if not found or v_invite.status <> 'pending' or v_invite.client_id is not null
     or not exists (select 1 from public.profiles p where p.id = v_invite.trainer_id and p.is_trainer) then
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;
  if v_invite.trainer_id = v_uid then
    raise exception 'You cannot accept your own invite' using errcode = '22023';
  end if;
  if v_invite.invite_email is not null then
    if v_my_email is null or v_invite.invite_email <> v_my_email then
      raise exception 'This invite was sent to a different email address' using errcode = '42501';
    end if;
  elsif p_code is null then
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;

  select * into v_existing from public.trainer_clients
   where trainer_id = v_invite.trainer_id and client_id = v_uid
   for update;
  if found then
    update public.trainer_clients set status = 'active', ended_at = null
     where id = v_existing.id
     returning * into v_existing;
    delete from public.trainer_clients where id = v_invite.id;
    return v_existing;
  end if;

  update public.trainer_clients
     set client_id = v_uid, status = 'active', ended_at = null
   where id = v_invite.id
   returning * into v_invite;
  return v_invite;
end;
$function$;

-- A revoked coach can't ask again (the admin turned it off on purpose); a declined one still can
CREATE OR REPLACE FUNCTION public.request_coach_access()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if (select p.is_trainer from public.profiles p where p.id = v_uid) then
    return 'approved';
  end if;
  insert into public.coach_access_requests as r (user_id, status, requested_at)
  values (v_uid, 'pending', now())
  on conflict on constraint coach_access_requests_pkey do update
    set status = 'pending', requested_at = now(), decided_at = null, decided_by = null
    where r.status = 'declined';
  return (select r.status from public.coach_access_requests r where r.user_id = v_uid);
end;
$function$;

-- Trainer Mode on or off for any account. Off leaves the request row 'revoked'; on, 'approved'.
-- Returns the new is_trainer.
create function public.admin_set_trainer_mode(p_user_id uuid, p_on boolean)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  v_status text := case when p_on then 'approved' else 'revoked' end;
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.profiles p set is_trainer = p_on where p.id = p_user_id;
  if not found then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  insert into public.coach_access_requests as r (user_id, status, decided_at, decided_by)
  values (p_user_id, v_status, now(), v_admin)
  on conflict on constraint coach_access_requests_pkey do update
    set status = excluded.status, decided_at = excluded.decided_at, decided_by = excluded.decided_by;
  insert into public.admin_actions (admin_id, target_id, action)
  values (v_admin, p_user_id, case when p_on then 'restore_trainer' else 'revoke_trainer' end);
  return p_on;
end;
$function$;
revoke all on function public.admin_set_trainer_mode(uuid, boolean) from public, anon;
grant execute on function public.admin_set_trainer_mode(uuid, boolean) to authenticated, service_role;

-- Block (no sign-in, sessions ended) or unblock an account. Admins can't be blocked.
-- Returns the new blocked state.
create function public.admin_set_account_blocked(p_user_id uuid, p_blocked boolean)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_blocked and exists (select 1 from public.app_admins a where a.user_id = p_user_id) then
    raise exception 'An admin cannot be blocked' using errcode = '22023';
  end if;
  -- A finite far-future date: Supabase Auth compares banned_until with the current time
  update auth.users u
     set banned_until = case when p_blocked then '2999-12-31 00:00:00+00'::timestamptz end
   where u.id = p_user_id;
  if not found then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  if p_blocked then
    -- Refresh tokens go with their sessions (on delete cascade)
    delete from auth.sessions s where s.user_id = p_user_id;
  end if;
  insert into public.admin_actions (admin_id, target_id, action)
  values (v_admin, p_user_id, case when p_blocked then 'block' else 'unblock' end);
  return p_blocked;
end;
$function$;
revoke all on function public.admin_set_account_blocked(uuid, boolean) from public, anon;
grant execute on function public.admin_set_account_blocked(uuid, boolean) to authenticated, service_role;

create function private.is_blocked(p_user_id uuid)
 returns boolean
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select coalesce((select u.banned_until > now() from auth.users u where u.id = p_user_id), false);
$function$;
revoke all on function private.is_blocked(uuid) from public, anon, authenticated;

-- The coaches list now also keeps revoked coaches (so the admin can restore them), and says
-- whether Trainer Mode is on and whether the account is blocked.
drop function public.admin_list_coaches();
create function public.admin_list_coaches()
 returns table(
   coach_id uuid,
   email text,
   full_name text,
   signed_up_at timestamp with time zone,
   active_clients integer,
   pending_invites integer,
   last_activity_at timestamp with time zone,
   is_trainer boolean,
   blocked boolean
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
  select
    p.id,
    p.email,
    p.full_name,
    p.created_at,
    (select count(*)::int from public.trainer_clients tc
      where tc.trainer_id = p.id and tc.status = 'active'),
    (select count(*)::int from public.trainer_clients tc
      where tc.trainer_id = p.id and tc.status = 'pending'),
    private.admin_coach_last_activity(p.id),
    p.is_trainer,
    private.is_blocked(p.id)
  from public.profiles p
  where p.is_trainer
     or exists (select 1 from public.coach_access_requests r where r.user_id = p.id and r.status = 'revoked')
  order by p.created_at;
end;
$function$;
revoke all on function public.admin_list_coaches() from public, anon;
grant execute on function public.admin_list_coaches() to authenticated, service_role;

drop function public.admin_get_coach(uuid);
create function public.admin_get_coach(p_coach_id uuid)
 returns table(
   coach_id uuid,
   email text,
   full_name text,
   is_trainer boolean,
   signed_up_at timestamp with time zone,
   active_clients integer,
   pending_invites integer,
   client_plans integer,
   templates integer,
   plan_edits_last_30_days integer,
   feedback_last_30_days integer,
   last_activity_at timestamp with time zone,
   blocked boolean,
   is_admin boolean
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
  select
    p.id,
    p.email,
    p.full_name,
    p.is_trainer,
    p.created_at,
    (select count(*)::int from public.trainer_clients tc
      where tc.trainer_id = p.id and tc.status = 'active'),
    (select count(*)::int from public.trainer_clients tc
      where tc.trainer_id = p.id and tc.status = 'pending'),
    (select count(*)::int from public.plans pl
      where pl.created_by = p.id and not pl.is_template and pl.user_id is distinct from p.id),
    ((select count(*)::int from public.plans pl where pl.created_by = p.id and pl.is_template)
     + (select count(*)::int from public.routines r
         where r.created_by = p.id and r.is_template and r.plan_id is null)),
    ((select count(*)::int from public.plans pl
       where pl.created_by = p.id and (pl.is_template or pl.user_id is distinct from p.id)
         and pl.updated_at >= now() - interval '30 days')
     + (select count(*)::int from public.routines r
         where r.created_by = p.id and (r.is_template or r.user_id is distinct from p.id)
           and r.updated_at >= now() - interval '30 days')),
    (select count(*)::int from public.workout_sessions ws
      where ws.reviewed_by = p.id and ws.reviewed_at >= now() - interval '30 days'),
    private.admin_coach_last_activity(p.id),
    private.is_blocked(p.id),
    exists (select 1 from public.app_admins a where a.user_id = p.id)
  from public.profiles p
  where p.id = p_coach_id;
end;
$function$;
revoke all on function public.admin_get_coach(uuid) from public, anon;
grant execute on function public.admin_get_coach(uuid) to authenticated, service_role;
