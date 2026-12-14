-- Rollback for 20261214150035_p33_3_admin_coach_detail (emergency use only; normally fix forward).
-- Roll back the app that calls admin_get_coach / admin_list_coach_clients first.
-- admin_list_coaches goes back to its P33.2 body (same results, last activity inlined).
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261214150035';

begin;

drop function public.admin_list_coach_clients(uuid);
drop function public.admin_get_coach(uuid);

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

drop function private.admin_coach_last_activity(uuid);

commit;
