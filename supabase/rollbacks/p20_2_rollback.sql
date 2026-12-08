-- Rollback for 20261208155915_p20_2_session_review (emergency use only; normally fix forward).
-- Drops the review RPC, its guard trigger and the review columns (feedback is lost).
-- Afterwards delete the history row so the pipeline doesn't think it's applied:
--   delete from supabase_migrations.schema_migrations where version = '20261208155915';

begin;

drop function public.review_client_session(uuid, text, boolean);
drop trigger workout_sessions_guard_review on public.workout_sessions;
drop function private.guard_session_review();
drop index public.idx_workout_sessions_reviewed_by;
alter table public.workout_sessions drop constraint workout_sessions_trainer_feedback_length;
alter table public.workout_sessions drop constraint workout_sessions_reviewed_by_fkey;
alter table public.workout_sessions drop column reviewed_by;
alter table public.workout_sessions drop column reviewed_at;
alter table public.workout_sessions drop column trainer_feedback;

commit;
