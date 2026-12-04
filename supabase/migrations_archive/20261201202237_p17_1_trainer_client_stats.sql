-- P17.1: per-client activity summary for the trainer roster.
-- SECURITY INVOKER: runs with the caller's permissions, so RLS on workout_sessions
-- and plans (active trainer only) decides what is visible.
create or replace function public.get_trainer_client_stats()
returns table (
  client_id uuid,
  last_workout_at timestamptz,
  workouts_last_7_days integer,
  plans_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$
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
$$;

revoke all on function public.get_trainer_client_stats() from public, anon;
grant execute on function public.get_trainer_client_stats() to authenticated;
