-- Rollback for 20261210020702_p24_4_session_feeling (emergency use only; normally fix forward).
-- Drops the athletes' ratings and notes (their content is lost). Roll back the app that sends
-- `feeling` / `feeling_note` first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261210020702';

begin;

alter table public.workout_sessions drop constraint workout_sessions_feeling_note_length;
alter table public.workout_sessions drop constraint workout_sessions_feeling_range;
alter table public.workout_sessions drop column feeling_note;
alter table public.workout_sessions drop column feeling;

commit;
