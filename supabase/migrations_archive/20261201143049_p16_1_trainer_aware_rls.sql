-- P16.1 (4/4): trainer-aware RLS
-- plans / routines / routine_exercises: owner or active trainer (read + write)
-- workout_sessions / session_exercises / session_sets: owner or active trainer read; owner-only write

drop policy "Users own their plans" on public.plans;
create policy plans_owner_or_trainer on public.plans
  for all to authenticated
  using (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id))
  with check (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id));

drop policy "Users own their routines" on public.routines;
create policy routines_owner_or_trainer on public.routines
  for all to authenticated
  using (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id))
  with check (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id));

drop policy "Users own their routine exercises" on public.routine_exercises;
create policy routine_exercises_owner_or_trainer on public.routine_exercises
  for all to authenticated
  using (exists (
    select 1 from public.routines r
     where r.id = routine_exercises.routine_id
       and (r.user_id = (select auth.uid()) or private.is_active_trainer_of(r.user_id))
  ))
  with check (exists (
    select 1 from public.routines r
     where r.id = routine_exercises.routine_id
       and (r.user_id = (select auth.uid()) or private.is_active_trainer_of(r.user_id))
  ));

-- workout_sessions
drop policy "Users own their sessions" on public.workout_sessions;
create policy workout_sessions_select on public.workout_sessions
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id));
create policy workout_sessions_insert_own on public.workout_sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy workout_sessions_update_own on public.workout_sessions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy workout_sessions_delete_own on public.workout_sessions
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- session_exercises
drop policy "Users own their session exercises" on public.session_exercises;
create policy session_exercises_select on public.session_exercises
  for select to authenticated
  using (exists (
    select 1 from public.workout_sessions ws
     where ws.id = session_exercises.session_id
       and (ws.user_id = (select auth.uid()) or private.is_active_trainer_of(ws.user_id))
  ));
create policy session_exercises_insert_own on public.session_exercises
  for insert to authenticated
  with check (exists (
    select 1 from public.workout_sessions ws
     where ws.id = session_exercises.session_id and ws.user_id = (select auth.uid())
  ));
create policy session_exercises_update_own on public.session_exercises
  for update to authenticated
  using (exists (
    select 1 from public.workout_sessions ws
     where ws.id = session_exercises.session_id and ws.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workout_sessions ws
     where ws.id = session_exercises.session_id and ws.user_id = (select auth.uid())
  ));
create policy session_exercises_delete_own on public.session_exercises
  for delete to authenticated
  using (exists (
    select 1 from public.workout_sessions ws
     where ws.id = session_exercises.session_id and ws.user_id = (select auth.uid())
  ));

-- session_sets
drop policy "Users own their session sets" on public.session_sets;
create policy session_sets_select on public.session_sets
  for select to authenticated
  using (exists (
    select 1 from public.session_exercises se
      join public.workout_sessions ws on ws.id = se.session_id
     where se.id = session_sets.session_exercise_id
       and (ws.user_id = (select auth.uid()) or private.is_active_trainer_of(ws.user_id))
  ));
create policy session_sets_insert_own on public.session_sets
  for insert to authenticated
  with check (exists (
    select 1 from public.session_exercises se
      join public.workout_sessions ws on ws.id = se.session_id
     where se.id = session_sets.session_exercise_id and ws.user_id = (select auth.uid())
  ));
create policy session_sets_update_own on public.session_sets
  for update to authenticated
  using (exists (
    select 1 from public.session_exercises se
      join public.workout_sessions ws on ws.id = se.session_id
     where se.id = session_sets.session_exercise_id and ws.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.session_exercises se
      join public.workout_sessions ws on ws.id = se.session_id
     where se.id = session_sets.session_exercise_id and ws.user_id = (select auth.uid())
  ));
create policy session_sets_delete_own on public.session_sets
  for delete to authenticated
  using (exists (
    select 1 from public.session_exercises se
      join public.workout_sessions ws on ws.id = se.session_id
     where se.id = session_sets.session_exercise_id and ws.user_id = (select auth.uid())
  ));
