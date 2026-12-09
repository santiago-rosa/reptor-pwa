-- Rollback for 20261209232815_p24_3_session_exercise_notes (emergency use only; normally fix forward).
-- Drops the athlete notes (their content is lost). Roll back the app that sends `notes` first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261209232815';

begin;

alter table public.session_exercises drop constraint session_exercises_notes_length;
alter table public.session_exercises drop column notes;

commit;
