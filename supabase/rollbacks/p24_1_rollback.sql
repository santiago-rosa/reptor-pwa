-- Rollback for 20261209025703_p24_1_set_types (emergency use only; normally fix forward).
-- Restores the P19.3 get_trainer_client_stats (warm-ups count toward volume) and drops set_type.
-- Only safe once no deployed app sends set_type (the P24.1 app does): roll the app back first.
-- Afterwards delete the history row so the pipeline doesn't think it's applied:
--   delete from supabase_migrations.schema_migrations where version = '20261209025703';

begin;

create or replace function public.get_trainer_client_stats()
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

alter table public.session_sets drop constraint session_sets_set_type_check;
alter table public.session_sets drop column set_type;

commit;
