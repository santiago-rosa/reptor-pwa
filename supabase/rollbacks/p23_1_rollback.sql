-- Rollback for 20261208212946_p23_1_custom_exercises (emergency use only; normally fix forward).
-- Restores the read-only catalog. Custom exercises can't simply be dropped while routines or
-- workouts use them (foreign keys), so this refuses to run if any exist: decide first whether to
-- remap those references to catalog exercises or to delete them, then rerun.
-- Afterwards delete the history row so the pipeline doesn't think it's applied:
--   delete from supabase_migrations.schema_migrations where version = '20261208212946';

begin;

do $$
begin
  if exists (select 1 from public.exercises where created_by is not null) then
    raise exception 'Custom exercises exist; remap or delete them before rolling back P23.1';
  end if;
end $$;

drop policy exercises_update on public.exercises;
drop policy exercises_insert on public.exercises;
drop policy exercises_select on public.exercises;
create policy "Exercises are readable by any authenticated user" on public.exercises
  as permissive for select to authenticated
  using (true);
grant delete, truncate on public.exercises to anon, authenticated;
grant insert, update on public.exercises to anon;

drop trigger session_exercises_guard_exercise on public.session_exercises;
drop trigger routine_exercises_guard_exercise on public.routine_exercises;
drop function private.guard_exercise_reference();
drop trigger exercises_enforce_owner on public.exercises;
drop function private.enforce_exercise_owner();

drop index public.exercises_custom_name_key;
drop index public.idx_exercises_created_by;
alter table public.exercises drop constraint exercises_custom_fields_check;
alter table public.exercises drop constraint exercises_created_by_fkey;
alter table public.exercises drop column archived_at;
alter table public.exercises drop column created_at;
alter table public.exercises drop column created_by;

commit;
