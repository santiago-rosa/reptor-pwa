-- Rollback for 20261216204702_p33_5_account_actions (emergency use only; normally fix forward).
-- Coaches revoked meanwhile stay without Trainer Mode (their request rows become 'declined', so they
-- can ask again); blocked accounts STAY blocked: unblock them first with admin_set_account_blocked
-- (or `update auth.users set banned_until = null where id = ...`). The audit log is dropped.
-- Roll back the app that calls admin_set_trainer_mode / admin_set_account_blocked first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261216204702';

begin;

drop function public.admin_set_account_blocked(uuid, boolean);
drop function public.admin_set_trainer_mode(uuid, boolean);

CREATE OR REPLACE FUNCTION private.is_active_trainer_of(p_client uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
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
  select exists (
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
  select exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and (
         tc.status = 'active'
         or (tc.status = 'archived' and tc.ended_at is not null and p_started_at < tc.ended_at)
       )
  );
$function$;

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

  if not found or v_invite.status <> 'pending' or v_invite.client_id is not null then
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

create or replace function public.request_coach_access()
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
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
    where r.status <> 'pending';
  return 'pending';
end;
$function$;

drop function public.admin_list_coaches();
create function public.admin_list_coaches()
 returns table(
   coach_id uuid,
   email text,
   full_name text,
   signed_up_at timestamp with time zone,
   active_clients integer,
   pending_invites integer,
   last_activity_at timestamp with time zone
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
    private.admin_coach_last_activity(p.id)
  from public.profiles p
  where p.is_trainer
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
   last_activity_at timestamp with time zone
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
    -- Plans they wrote for a client (current or former)
    (select count(*)::int from public.plans pl
      where pl.created_by = p.id and not pl.is_template and pl.user_id is distinct from p.id),
    -- Templates as the Templates page shows them: template plans, and template routines outside one
    ((select count(*)::int from public.plans pl where pl.created_by = p.id and pl.is_template)
     + (select count(*)::int from public.routines r
         where r.created_by = p.id and r.is_template and r.plan_id is null)),
    -- Plans and routines (for clients or templates) changed in the last 30 days
    ((select count(*)::int from public.plans pl
       where pl.created_by = p.id and (pl.is_template or pl.user_id is distinct from p.id)
         and pl.updated_at >= now() - interval '30 days')
     + (select count(*)::int from public.routines r
         where r.created_by = p.id and (r.is_template or r.user_id is distinct from p.id)
           and r.updated_at >= now() - interval '30 days')),
    (select count(*)::int from public.workout_sessions ws
      where ws.reviewed_by = p.id and ws.reviewed_at >= now() - interval '30 days'),
    private.admin_coach_last_activity(p.id)
  from public.profiles p
  where p.id = p_coach_id;
end;
$function$;
revoke all on function public.admin_get_coach(uuid) from public, anon;
grant execute on function public.admin_get_coach(uuid) to authenticated, service_role;

drop function private.is_blocked(uuid);
drop function private.caller_is_trainer();
drop table public.admin_actions;

update public.coach_access_requests set status = 'declined' where status = 'revoked';
alter table public.coach_access_requests drop constraint coach_access_requests_status_check;
alter table public.coach_access_requests add constraint coach_access_requests_status_check
  check (status in ('pending', 'approved', 'declined'));

commit;
