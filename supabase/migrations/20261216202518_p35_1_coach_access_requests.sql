-- P35.1: Trainer Mode is granted, not self-served. Until now any signed-in account could set its
-- own profiles.is_trainer (column grant + profiles_update_own), even straight through the API.
--
-- From here on the column changes only inside SECURITY DEFINER functions: an athlete asks with
-- request_coach_access(), the admin answers with admin_decide_coach_request(). Accounts that are
-- already coaches keep Trainer Mode (nothing is reset). coach_access_requests is readable and
-- writable by nobody through the API (RLS on, no policies, no privileges), like coach_subscriptions.
--
-- Contract step: a cached old app that still patches is_trainer gets 42501 and shows an error
-- until it updates itself. Accepted (2026-12-16): about 10 users, and the patch was the hole.
-- Rollback: supabase/rollbacks/p35_1_rollback.sql

revoke update (is_trainer) on public.profiles from authenticated;

create table public.coach_access_requests (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'pending',
  requested_at timestamp with time zone not null default now(),
  decided_at timestamp with time zone,
  decided_by uuid references auth.users(id) on delete set null,
  constraint coach_access_requests_status_check check (status in ('pending', 'approved', 'declined'))
);

create index idx_coach_access_requests_decided_by on public.coach_access_requests using btree (decided_by);

alter table public.coach_access_requests enable row level security;
revoke all on table public.coach_access_requests from public, anon, authenticated;

-- The caller's own state: 'approved' once Trainer Mode is on (however it got there), else the
-- request's status, else 'none'.
create function public.my_coach_access()
 returns text
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select case
    when (select p.is_trainer from public.profiles p where p.id = (select auth.uid())) then 'approved'
    else coalesce(
      (select r.status from public.coach_access_requests r where r.user_id = (select auth.uid())),
      'none')
  end;
$function$;

revoke all on function public.my_coach_access() from public, anon;
grant execute on function public.my_coach_access() to authenticated, service_role;

-- Ask for Trainer Mode. Idempotent: asking again while pending changes nothing; a declined
-- request goes back to pending (the admin can decline again). Returns the caller's new state.
create function public.request_coach_access()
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

revoke all on function public.request_coach_access() from public, anon;
grant execute on function public.request_coach_access() to authenticated, service_role;

-- Pending requests, oldest first, for the admin overview
create function public.admin_list_coach_requests()
 returns table(
   user_id uuid,
   email text,
   full_name text,
   requested_at timestamp with time zone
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
  select r.user_id, p.email, p.full_name, r.requested_at
  from public.coach_access_requests r
  join public.profiles p on p.id = r.user_id
  where r.status = 'pending'
  order by r.requested_at, r.user_id;
end;
$function$;

revoke all on function public.admin_list_coach_requests() from public, anon;
grant execute on function public.admin_list_coach_requests() to authenticated, service_role;

-- Approve (Trainer Mode on) or decline a pending request. Returns the new status.
create function public.admin_decide_coach_request(p_user_id uuid, p_approve boolean)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_status text := case when p_approve then 'approved' else 'declined' end;
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.coach_access_requests r
     set status = v_status, decided_at = now(), decided_by = (select auth.uid())
   where r.user_id = p_user_id and r.status = 'pending';
  if not found then
    raise exception 'Coach request not found' using errcode = 'P0002';
  end if;
  if p_approve then
    update public.profiles p set is_trainer = true where p.id = p_user_id;
  end if;
  return v_status;
end;
$function$;

revoke all on function public.admin_decide_coach_request(uuid, boolean) from public, anon;
grant execute on function public.admin_decide_coach_request(uuid, boolean) to authenticated, service_role;
