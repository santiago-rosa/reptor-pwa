-- Rollback for 20261218160237_p36_6_gym_workouts (emergency use only; normally fix forward).
-- Gym staff stop reading members' workouts and leaving feedback; feedback already written stays.
-- Roll back the app's gym workout screens first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261218160237';

begin;

drop policy workout_sessions_select_gym_staff on public.workout_sessions;

-- review_client_session as in P20.2
create or replace function public.review_client_session(p_session_id uuid, p_feedback text, p_reviewed boolean)
 returns public.workout_sessions
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_session public.workout_sessions;
  v_feedback text := nullif(btrim(p_feedback), '');
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_session from public.workout_sessions where id = p_session_id;
  -- Same answer for "doesn't exist" and "not your active client": nothing to learn by probing
  if not found or v_session.user_id is null or not private.is_active_trainer_of(v_session.user_id) then
    raise exception 'Workout not found' using errcode = 'P0002';
  end if;
  if v_session.finished_at is null then
    raise exception 'Only finished workouts can be reviewed' using errcode = '22023';
  end if;

  update public.workout_sessions
     set trainer_feedback = v_feedback,
         reviewed_at = case when coalesce(p_reviewed, false) then coalesce(v_session.reviewed_at, now()) end,
         reviewed_by = case when coalesce(p_reviewed, false) or v_feedback is not null then v_uid end
   where id = p_session_id
  returning * into v_session;
  return v_session;
end;
$function$;

drop function private.is_org_staff_of_current_member(uuid);
drop function private.can_org_staff_read_session(uuid, timestamp with time zone);

commit;
