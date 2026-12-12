-- P33.1: admin mode foundation. The app owner oversees the whole app (coaches, clients, activity).
--
-- app_admins lists the admins. It is readable and writable by nobody through the API: RLS is on
-- with no policies, and anon/authenticated have no privileges at all. Rows are added by SQL on the
-- live database (never by a migration, so no account id lands in the repo, and never from the app).
--
-- private.is_admin() is the one check every admin RPC starts with. public.is_app_admin() lets the
-- app ask "am I an admin?" for the caller only. Admin data comes only from SECURITY DEFINER RPCs
-- that check is_admin() first and return aggregates: no table policy changes, so nothing an
-- athlete or coach can read changes. Expand-only.
-- Rollback: supabase/rollbacks/p33_1_rollback.sql

create table public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamp with time zone not null default now()
);
alter table public.app_admins enable row level security;
revoke all on table public.app_admins from public, anon, authenticated;

create function private.is_admin()
 returns boolean
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select exists (select 1 from public.app_admins a where a.user_id = (select auth.uid()));
$function$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- The caller's own admin status: reveals nothing about anyone else
create function public.is_app_admin()
 returns boolean
 language sql
 stable
 set search_path to ''
as $function$
  select private.is_admin();
$function$;

revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated, service_role;

-- Headline numbers for the admin overview. Counts only, no names or workout contents.
create function public.admin_get_overview()
 returns table(
   total_users integer,
   total_coaches integer,
   active_links integer,
   pending_invites integer,
   signups_last_7_days integer,
   workouts_last_7_days integer,
   active_athletes_last_7_days integer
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
    (select count(*)::int from public.profiles),
    (select count(*)::int from public.profiles p where p.is_trainer),
    (select count(*)::int from public.trainer_clients tc where tc.status = 'active'),
    (select count(*)::int from public.trainer_clients tc where tc.status = 'pending'),
    (select count(*)::int from public.profiles p where p.created_at >= now() - interval '7 days'),
    (select count(*)::int from public.workout_sessions ws
      where ws.finished_at is not null and ws.started_at >= now() - interval '7 days'),
    (select count(distinct ws.user_id)::int from public.workout_sessions ws
      where ws.finished_at is not null and ws.started_at >= now() - interval '7 days');
end;
$function$;

revoke all on function public.admin_get_overview() from public, anon;
grant execute on function public.admin_get_overview() to authenticated, service_role;
