-- P24.1: set types. Each logged set is normal, warm-up, failure or drop (see ADR 31).
--
-- Expand-only: a new column with a default. The app in production (and cached PWAs, and offline
-- workouts queued by them days ago) never sends set_type, so new rows get 'normal' and re-synced
-- rows keep whatever they have: a PostgREST upsert only updates the columns it sends.
--
-- Warm-up sets don't count toward volume. get_trainer_client_stats() keeps its signature (so it
-- is replaced in place, grants untouched) and leaves warm-ups out of volume_last_7_days, the same
-- rule the app applies to history and progress.
-- Rollback: supabase/rollbacks/p24_1_rollback.sql

alter table public.session_sets
  add column set_type text default 'normal' not null;

alter table public.session_sets
  add constraint session_sets_set_type_check
  check (set_type = any (array['normal'::text, 'warmup'::text, 'failure'::text, 'drop'::text]));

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
             and ss.is_completed
             and ss.set_type <> 'warmup')
    from public.trainer_clients tc
   where tc.trainer_id = (select auth.uid())
     and tc.status = 'active'
     and tc.client_id is not null;
$function$;
