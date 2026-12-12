-- P33.2: the admin's coaches overview. One row per account with Trainer Mode on: who they are,
-- how many clients they coach, pending invites, and when they last did coaching work.
--
-- Metadata only (names, emails, counts, dates), never workout or plan contents. SECURITY DEFINER,
-- refused with 42501 unless private.is_admin(). No table or policy changes. Expand-only.
-- Rollback: supabase/rollbacks/p33_2_rollback.sql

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
    -- Coaching work only: plans and routines they wrote for a client or as a template (not their
    -- own training), and feedback they left on a client's workout. greatest() skips nulls.
    greatest(
      (select max(pl.updated_at) from public.plans pl
        where pl.created_by = p.id and (pl.is_template or pl.user_id is distinct from p.id)),
      (select max(r.updated_at) from public.routines r
        where r.created_by = p.id and (r.is_template or r.user_id is distinct from p.id)),
      (select max(ws.reviewed_at) from public.workout_sessions ws
        where ws.reviewed_by = p.id)
    )
  from public.profiles p
  where p.is_trainer
  order by p.created_at;
end;
$function$;

revoke all on function public.admin_list_coaches() from public, anon;
grant execute on function public.admin_list_coaches() to authenticated, service_role;
