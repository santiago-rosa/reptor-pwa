-- P24.4: "How did you feel?" when finishing a workout: a 1-5 rating (1 = awful, 5 = great)
-- and an optional short note, written by the athlete. See ADR 35.
--
-- Expand-only: two nullable columns. Older apps never send them, so their rows get null, and
-- their re-sync upserts keep a stored rating (an upsert only updates the columns it sends).
-- No policy change: session writes stay owner-only (ADR 4), so a coach reads the rating through
-- the existing workout_sessions read policy but can't change it. The review guard (P20.2) only
-- covers the review fields, so the athlete's own write passes.
-- Rollback: supabase/rollbacks/p24_4_rollback.sql

alter table public.workout_sessions
  add column feeling smallint,
  add column feeling_note text,
  add constraint workout_sessions_feeling_range check (feeling is null or feeling between 1 and 5),
  add constraint workout_sessions_feeling_note_length check (feeling_note is null or char_length(feeling_note) <= 500);
