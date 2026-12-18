-- P36.6: a gym's staff read its members' workouts and leave feedback (Epic 36, rules 10, 13, 17).
-- Workouts aren't tagged with a gym: a member's training is theirs, and joining a gym lets its
-- coaches see it (the consent on the join page says so), the same as a personal coach sees a
-- client's. After a member leaves, the gym keeps read-only access to workouts from before the leave
-- date (rule 17, like P18.4). Feedback goes through the existing review_client_session, which now
-- also accepts the staff of a gym the athlete is a current member of; ex-members are read-only.
--
-- Additive only:
--   * a NEW select policy on workout_sessions (session_exercises / session_sets follow it, their
--     policies are EXISTS on the parent);
--   * review_client_session: one more allowed caller; everything else unchanged (one feedback slot
--     per workout, reviewed_by says who wrote it, the guard trigger still blocks direct writes).
-- Personal coaching is pinned by 23_no_org_baseline_test.
-- Rollback: supabase/rollbacks/p36_6_rollback.sql

-- Like can_trainer_read_session, for the gym's staff: a current member's workouts, or an
-- ex-member's from before they left
create function private.can_org_staff_read_session(p_member uuid, p_started_at timestamp with time zone)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists (
    select 1
      from public.organization_members me
      join public.organization_members them on them.org_id = me.org_id
     where me.user_id = (select auth.uid()) and me.status = 'active' and me.role in ('owner', 'coach')
       and them.user_id = p_member and them.role = 'member'
       and (them.status = 'active' or (them.status = 'left' and them.left_at is not null and p_started_at < them.left_at))
  );
$function$;
revoke all on function private.can_org_staff_read_session(uuid, timestamp with time zone) from public, anon;
grant execute on function private.can_org_staff_read_session(uuid, timestamp with time zone) to authenticated;

-- Staff of a gym where p_member is a current member (feedback needs a current member)
create function private.is_org_staff_of_current_member(p_member uuid)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists (
    select 1
      from public.organization_members me
      join public.organization_members them on them.org_id = me.org_id
     where me.user_id = (select auth.uid()) and me.status = 'active' and me.role in ('owner', 'coach')
       and them.user_id = p_member and them.role = 'member' and them.status = 'active'
  );
$function$;
revoke all on function private.is_org_staff_of_current_member(uuid) from public, anon;
grant execute on function private.is_org_staff_of_current_member(uuid) to authenticated;

create policy workout_sessions_select_gym_staff on public.workout_sessions as permissive for select to authenticated
  using (private.can_org_staff_read_session(user_id, started_at));

-- Unchanged from P20.2 except who may review: an active personal coach, or the gym's staff
CREATE OR REPLACE FUNCTION public.review_client_session(p_session_id uuid, p_feedback text, p_reviewed boolean)
 RETURNS public.workout_sessions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_session public.workout_sessions;
  v_feedback text := nullif(btrim(p_feedback), '');
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_session from public.workout_sessions where id = p_session_id;
  -- Same answer for "doesn't exist" and "not yours to review": nothing to learn by probing
  if not found or v_session.user_id is null
     or not (private.is_active_trainer_of(v_session.user_id) or private.is_org_staff_of_current_member(v_session.user_id)) then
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
