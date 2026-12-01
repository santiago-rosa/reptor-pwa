-- Rollback for P16.1 (NOT applied automatically). Restores the pre-MVP2 single-policy-per-table state.
-- Destroys profiles, trainer_clients and created_by data. Run manually only if needed.

begin;

-- 4/4: restore original policies
drop policy if exists plans_owner_or_trainer on public.plans;
create policy "Users own their plans" on public.plans for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists routines_owner_or_trainer on public.routines;
create policy "Users own their routines" on public.routines for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists routine_exercises_owner_or_trainer on public.routine_exercises;
create policy "Users own their routine exercises" on public.routine_exercises for all
  using (exists (select 1 from public.routines where routines.id = routine_exercises.routine_id and routines.user_id = (select auth.uid())))
  with check (exists (select 1 from public.routines where routines.id = routine_exercises.routine_id and routines.user_id = (select auth.uid())));

drop policy if exists workout_sessions_select on public.workout_sessions;
drop policy if exists workout_sessions_insert_own on public.workout_sessions;
drop policy if exists workout_sessions_update_own on public.workout_sessions;
drop policy if exists workout_sessions_delete_own on public.workout_sessions;
create policy "Users own their sessions" on public.workout_sessions for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists session_exercises_select on public.session_exercises;
drop policy if exists session_exercises_insert_own on public.session_exercises;
drop policy if exists session_exercises_update_own on public.session_exercises;
drop policy if exists session_exercises_delete_own on public.session_exercises;
create policy "Users own their session exercises" on public.session_exercises for all
  using (exists (select 1 from public.workout_sessions where workout_sessions.id = session_exercises.session_id and workout_sessions.user_id = (select auth.uid())))
  with check (exists (select 1 from public.workout_sessions where workout_sessions.id = session_exercises.session_id and workout_sessions.user_id = (select auth.uid())));

drop policy if exists session_sets_select on public.session_sets;
drop policy if exists session_sets_insert_own on public.session_sets;
drop policy if exists session_sets_update_own on public.session_sets;
drop policy if exists session_sets_delete_own on public.session_sets;
create policy "Users own their session sets" on public.session_sets for all
  using (exists (select 1 from public.session_exercises se join public.workout_sessions ws on ws.id = se.session_id where se.id = session_sets.session_exercise_id and ws.user_id = (select auth.uid())))
  with check (exists (select 1 from public.session_exercises se join public.workout_sessions ws on ws.id = se.session_id where se.id = session_sets.session_exercise_id and ws.user_id = (select auth.uid())));

-- 3/4: created_by
drop trigger if exists plans_enforce_attribution on public.plans;
drop trigger if exists routines_enforce_attribution on public.routines;
drop function if exists private.enforce_attribution();
drop index if exists public.idx_plans_user_id, public.idx_plans_created_by,
  public.idx_routines_user_id, public.idx_routines_created_by, public.idx_workout_sessions_user_id;
alter table public.plans drop column if exists created_by;
alter table public.routines drop column if exists created_by;

-- 2/4 + 1/4: trainer_clients, profiles, triggers, private schema
drop table if exists public.trainer_clients;
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists on_auth_user_email_changed on auth.users;
drop table if exists public.profiles;
drop schema if exists private cascade;

commit;
