-- P19.3: weekly training volume in the trainer's roster stats, and one definition shared with
-- the client page: a workout is a *finished* session, dated by when it *started*.
--
-- The return type gains a column, so the function is dropped and recreated (atomic inside this
-- migration's transaction). Expand-only: the app in production reads columns by name and ignores
-- the new `volume_last_7_days`.
--
-- Still SECURITY INVOKER: RLS on sessions/sets/plans applies to the calling trainer.
-- Rollback: supabase/rollbacks/p19_3_rollback.sql

drop function public.get_trainer_client_stats();

create function public.get_trainer_client_stats()
 returns table(
   client_id uuid,
   last_workout_at timestamp with time zone,
   workouts_last_7_days integer,
   plans_count integer,
   volume_last_7_days numeric
 )
 language sql
 stable
 set search_path to ''
as $function$
  select tc.client_id,
         (select max(ws.started_at) from public.workout_sessions ws
           where ws.user_id = tc.client_id and ws.finished_at is not null),
         (select count(*)::int from public.workout_sessions ws
           where ws.user_id = tc.client_id and ws.finished_at is not null
             and ws.started_at >= now() - interval '7 days'),
         (select count(*)::int from public.plans p
           where p.user_id = tc.client_id and not p.is_template),
         (select coalesce(sum(ss.weight_kg * ss.reps), 0)
            from public.workout_sessions ws
            join public.session_exercises se on se.session_id = ws.id
            join public.session_sets ss on ss.session_exercise_id = se.id
           where ws.user_id = tc.client_id and ws.finished_at is not null
             and ws.started_at >= now() - interval '7 days'
             and ss.is_completed)
    from public.trainer_clients tc
   where tc.trainer_id = (select auth.uid())
     and tc.status = 'active'
     and tc.client_id is not null;
$function$;

revoke all on function public.get_trainer_client_stats() from public, anon;
grant execute on function public.get_trainer_client_stats() to authenticated, service_role;
