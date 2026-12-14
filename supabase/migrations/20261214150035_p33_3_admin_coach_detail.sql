-- P33.3: the admin opens one coach: their numbers and recent coaching activity, and their active
-- clients with how much each one trains.
--
-- Counts and dates only: no workout, plan or note contents. Both RPCs are SECURITY DEFINER and
-- refused with 42501 unless private.is_admin(). The last-activity rule from P33.2 moves into one
-- private helper that both the coaches list and the detail use (admin_list_coaches keeps its
-- signature and results). No table or policy changes. Expand-only.
-- Rollback: supabase/rollbacks/p33_3_rollback.sql

-- Coaching work only: plans and routines the coach wrote for someone else or as a template, and
-- feedback they left on a workout. Their own training doesn't count. greatest() skips nulls.
-- Invoker, and callable by nobody through the API: only the admin RPCs (run as owner) use it.
create function private.admin_coach_last_activity(p_coach_id uuid)
 returns timestamp with time zone
 language sql
 stable
 set search_path to ''
as $function$
  select greatest(
    (select max(pl.updated_at) from public.plans pl
      where pl.created_by = p_coach_id and (pl.is_template or pl.user_id is distinct from p_coach_id)),
    (select max(r.updated_at) from public.routines r
      where r.created_by = p_coach_id and (r.is_template or r.user_id is distinct from p_coach_id)),
    (select max(ws.reviewed_at) from public.workout_sessions ws
      where ws.reviewed_by = p_coach_id)
  );
$function$;

revoke all on function private.admin_coach_last_activity(uuid) from public, anon, authenticated;

create or replace function public.admin_list_coaches()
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

-- One coach. No row when the id isn't an account. Works for an account that has since turned
-- Trainer Mode off (is_trainer says so), so an old link from the list still opens.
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

-- The coach's active clients. linked_since is when the link became active: accepting an invite
-- is the last change an active link gets (trainer_clients.updated_at).
create function public.admin_list_coach_clients(p_coach_id uuid)
 returns table(
   client_id uuid,
   email text,
   full_name text,
   linked_since timestamp with time zone,
   workouts_last_30_days integer,
   last_workout_at timestamp with time zone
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
    c.id,
    c.email,
    c.full_name,
    tc.updated_at,
    (select count(*)::int from public.workout_sessions ws
      where ws.user_id = c.id and ws.finished_at is not null
        and ws.started_at >= now() - interval '30 days'),
    (select max(ws.started_at) from public.workout_sessions ws
      where ws.user_id = c.id and ws.finished_at is not null)
  from public.trainer_clients tc
  join public.profiles c on c.id = tc.client_id
  where tc.trainer_id = p_coach_id and tc.status = 'active'
  order by tc.updated_at;
end;
$function$;

revoke all on function public.admin_list_coach_clients(uuid) from public, anon;
grant execute on function public.admin_list_coach_clients(uuid) to authenticated, service_role;
