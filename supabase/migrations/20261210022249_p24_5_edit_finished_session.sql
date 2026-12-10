-- P24.5: the athlete edits a finished workout from history: title, "How did you feel?", and per
-- exercise the note and the sets (change, add, remove). See ADR 36.
--
-- Writes go through public.edit_finished_session, one transaction: either the whole edit lands
-- or nothing changes. The app's normal save path (upserts, and on failure deletes the workout to
-- undo a half-saved new one) must never be used on a workout that is already in history.
-- SECURITY DEFINER with its own owner check, so it can also stamp edited_at, which a trigger
-- keeps out of reach of direct API writes (like the P20.2 review fields).
--
-- Expand-only: one nullable column and a new function. Older apps never send edited_at, so their
-- writes and re-sync upserts leave it alone. No policy change.
-- Rollback: supabase/rollbacks/p24_5_rollback.sql

alter table public.workout_sessions add column edited_at timestamp with time zone;

-- Only edit_finished_session (running as its owner) may set edited_at
create function private.guard_session_edited_at()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.edited_at is not null then
        raise exception 'edited_at is set by editing the workout' using errcode = '42501';
      end if;
    elsif new.edited_at is distinct from old.edited_at then
      raise exception 'edited_at is set by editing the workout' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

create trigger workout_sessions_guard_edited_at before insert or update on public.workout_sessions
  for each row execute function private.guard_session_edited_at();

-- p_exercises: [{ "id": <session_exercises.id>, "notes": text|null,
--                 "sets": [{ "id": uuid, "weight_kg": n, "reps": n, "rpe": n|null, "set_type": text, "is_completed": bool }] }]
-- Each listed exercise's sets become exactly the given ones, numbered in order (ids kept, new ids
-- inserted, missing ones deleted). Exercises that aren't listed are left as they are.
create function public.edit_finished_session(
  p_session_id uuid,
  p_title text,
  p_feeling smallint,
  p_feeling_note text,
  p_exercises jsonb
)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_session public.workout_sessions;
  v_title text := btrim(p_title);
  v_ex jsonb;
  v_set jsonb;
  v_ex_id uuid;
  v_keep uuid[];
  v_number integer;
  v_weight numeric;
  v_reps integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_session from public.workout_sessions where id = p_session_id;
  -- Same answer for "doesn't exist" and "not yours": coaches read workouts but never edit them
  if not found or v_session.user_id is distinct from v_uid then
    raise exception 'Workout not found' using errcode = 'P0002';
  end if;
  if v_session.finished_at is null then
    raise exception 'Only finished workouts can be edited' using errcode = '22023';
  end if;
  if v_title is null or v_title = '' or char_length(v_title) > 200 then
    raise exception 'The title must be 1 to 200 characters' using errcode = '22023';
  end if;
  if p_exercises is null or jsonb_typeof(p_exercises) <> 'array' then
    raise exception 'Exercises must be a list' using errcode = '22023';
  end if;

  update public.workout_sessions
     set title = v_title,
         feeling = p_feeling,
         feeling_note = nullif(btrim(p_feeling_note), ''),
         edited_at = now()
   where id = p_session_id;

  for v_ex in select value from jsonb_array_elements(p_exercises) loop
    v_ex_id := (v_ex->>'id')::uuid;
    if not exists (select 1 from public.session_exercises where id = v_ex_id and session_id = p_session_id) then
      raise exception 'That exercise is not part of this workout' using errcode = '22023';
    end if;
    if jsonb_typeof(v_ex->'sets') is distinct from 'array' or jsonb_array_length(v_ex->'sets') = 0 then
      raise exception 'Each exercise needs at least one set' using errcode = '22023';
    end if;

    update public.session_exercises set notes = nullif(btrim(v_ex->>'notes'), '') where id = v_ex_id;

    select array_agg((s.value->>'id')::uuid) into v_keep from jsonb_array_elements(v_ex->'sets') s;
    delete from public.session_sets where session_exercise_id = v_ex_id and id <> all (v_keep);

    v_number := 0;
    for v_set in select value from jsonb_array_elements(v_ex->'sets') loop
      v_number := v_number + 1;
      v_weight := (v_set->>'weight_kg')::numeric;
      v_reps := (v_set->>'reps')::integer;
      if v_weight is null or v_weight < 0 or v_reps is null or v_reps < 0 then
        raise exception 'Weight and reps must be zero or more' using errcode = '22023';
      end if;

      update public.session_sets
         set weight_kg = v_weight,
             reps = v_reps,
             rpe = (v_set->>'rpe')::numeric,
             set_type = coalesce(v_set->>'set_type', 'normal'),
             is_completed = coalesce((v_set->>'is_completed')::boolean, false),
             set_number = v_number
       where id = (v_set->>'id')::uuid and session_exercise_id = v_ex_id;
      if not found then
        -- A set added while editing (an id used anywhere else fails on the primary key)
        insert into public.session_sets (id, session_exercise_id, weight_kg, reps, rpe, set_type, is_completed, set_number)
        values ((v_set->>'id')::uuid, v_ex_id, v_weight, v_reps, (v_set->>'rpe')::numeric,
                coalesce(v_set->>'set_type', 'normal'), coalesce((v_set->>'is_completed')::boolean, false), v_number);
      end if;
    end loop;
  end loop;
end;
$function$;

revoke all on function private.guard_session_edited_at() from public, anon, authenticated, service_role;
revoke all on function public.edit_finished_session(uuid, text, smallint, text, jsonb) from public, anon;
grant execute on function public.edit_finished_session(uuid, text, smallint, text, jsonb) to authenticated, service_role;
