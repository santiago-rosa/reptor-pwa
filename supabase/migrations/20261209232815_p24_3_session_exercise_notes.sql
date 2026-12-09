-- P24.3: the athlete's own note on each exercise of a workout (e.g. "seat on 4, left knee
-- felt off"). Distinct from the coach's cue (routine_exercises.notes, P20.1), which is copied
-- into the workout on the device and never saved with it (ADR 27). See ADR 34.
--
-- Expand-only: a nullable column. Older apps never send it, so their rows get null, and their
-- re-sync upserts keep a stored note (an upsert only updates the columns it sends).
-- No policy change: session writes stay owner-only (ADR 4), and coaches read it through the
-- existing session_exercises read policy (active coach, or an ex-coach for pre-unlink workouts).
-- Rollback: supabase/rollbacks/p24_3_rollback.sql

alter table public.session_exercises
  add column notes text,
  add constraint session_exercises_notes_length check (notes is null or char_length(notes) <= 2000);
