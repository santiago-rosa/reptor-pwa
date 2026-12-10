-- Rollback for 20261210022249_p24_5_edit_finished_session (emergency use only; normally fix forward).
-- Removes editing finished workouts and the "edited" marker (edits already made stay; only the
-- marker is lost). Roll back the app that calls edit_finished_session first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261210022249';

begin;

drop function public.edit_finished_session(uuid, text, smallint, text, jsonb);
drop trigger workout_sessions_guard_edited_at on public.workout_sessions;
drop function private.guard_session_edited_at();
alter table public.workout_sessions drop column edited_at;

commit;
