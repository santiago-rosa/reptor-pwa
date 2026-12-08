-- P20.2: a coach reviews a client's finished workout: written feedback, a reviewed mark, and who
-- wrote it (a client can have several coaches, ADR 3).
--
-- Expand-only: three nullable columns. The app in production reads sessions with `*` and writes
-- them with an explicit column list that never includes these, so it keeps working, including
-- offline-queue upserts that arrive days later (they leave the review untouched).
--
-- Writes: only through public.review_client_session (SECURITY DEFINER). It checks that the caller
-- is an *active* coach of the session's owner and that the workout is finished, then updates the
-- review fields and nothing else. The session RLS policies are unchanged: everything else on a
-- session stays owner-only. A trigger rejects any other write to the review fields made through
-- the API (role authenticated/anon), so neither the athlete nor a coach can forge or bypass it.
-- Rollback: supabase/rollbacks/p20_2_rollback.sql

alter table public.workout_sessions
  add column trainer_feedback text,
  add column reviewed_at timestamp with time zone,
  add column reviewed_by uuid;

alter table public.workout_sessions
  add constraint workout_sessions_reviewed_by_fkey foreign key (reviewed_by) references public.profiles(id) on delete set null;
alter table public.workout_sessions
  add constraint workout_sessions_trainer_feedback_length check (trainer_feedback is null or char_length(trainer_feedback) <= 2000);

create index idx_workout_sessions_reviewed_by on public.workout_sessions using btree (reviewed_by);

-- Direct API writes may not touch the review fields; the RPC runs as its owner, so it passes.
create function private.guard_session_review()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.trainer_feedback is not null or new.reviewed_at is not null or new.reviewed_by is not null then
        raise exception 'Review fields are set by the coach''s review' using errcode = '42501';
      end if;
    elsif (new.trainer_feedback, new.reviewed_at, new.reviewed_by)
          is distinct from (old.trainer_feedback, old.reviewed_at, old.reviewed_by) then
      raise exception 'Review fields are set by the coach''s review' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

create trigger workout_sessions_guard_review before insert or update on public.workout_sessions
  for each row execute function private.guard_session_review();

-- p_feedback: blank or null clears it. p_reviewed: mark (keeps the first review time) or unmark.
create function public.review_client_session(p_session_id uuid, p_feedback text, p_reviewed boolean)
 returns public.workout_sessions
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_session public.workout_sessions;
  v_feedback text := nullif(btrim(p_feedback), '');
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_session from public.workout_sessions where id = p_session_id;
  -- Same answer for "doesn't exist" and "not your active client": nothing to learn by probing
  if not found or v_session.user_id is null or not private.is_active_trainer_of(v_session.user_id) then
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

revoke all on function private.guard_session_review() from public, anon, authenticated, service_role;
revoke all on function public.review_client_session(uuid, text, boolean) from public, anon;
grant execute on function public.review_client_session(uuid, text, boolean) to authenticated, service_role;
