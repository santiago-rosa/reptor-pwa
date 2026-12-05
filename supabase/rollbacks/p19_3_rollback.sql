-- Rollback for 20261205163515_p19_3_client_stats_volume (emergency use only; normally fix forward).
-- Restores the pre-P19.3 get_trainer_client_stats (no volume; dates by finished_at).
-- Afterwards delete the history row so the pipeline doesn't think it's applied:
--   delete from supabase_migrations.schema_migrations where version = '20261205163515';

begin;

drop function public.get_trainer_client_stats();

create function public.get_trainer_client_stats()
 returns table(client_id uuid, last_workout_at timestamp with time zone, workouts_last_7_days integer, plans_count integer)
 language sql
 stable
 set search_path to ''
as $function$
  select tc.client_id,
         (select max(ws.finished_at) from public.workout_sessions ws
           where ws.user_id = tc.client_id and ws.finished_at is not null),
         (select count(*)::int from public.workout_sessions ws
           where ws.user_id = tc.client_id and ws.finished_at >= now() - interval '7 days'),
         (select count(*)::int from public.plans p where p.user_id = tc.client_id)
    from public.trainer_clients tc
   where tc.trainer_id = (select auth.uid())
     and tc.status = 'active'
     and tc.client_id is not null;
$function$;

revoke all on function public.get_trainer_client_stats() from public, anon;
grant execute on function public.get_trainer_client_stats() to authenticated, service_role;

commit;
