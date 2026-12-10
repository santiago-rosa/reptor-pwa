-- P27.3: timed sets. A routine exercise can target seconds instead of reps ("30″ crunch",
-- planks), and a logged set records the seconds done. See ADR 39.
--
-- Model:
-- - routine_exercises.target_seconds: null = a reps exercise. When set, it's the target and the
--   app writes reps_min = 1 (reps_max null) as a placeholder, so an app from before P27.3 still
--   shows and saves the routine (as "1 rep"). Editing that routine in such an app re-inserts its
--   rows without target_seconds, turning it back into reps: acceptable, like supersets (P24.2a).
-- - session_sets.duration_seconds: null = a reps set. A timed set stores reps = 0 and keeps its
--   weight (weighted planks, carries). The target is copied to the device at start, like the rep
--   target, so session_exercises gets no column.
--
-- Expand-only: older apps never send either column, so their rows get null, and their re-sync
-- upserts keep the stored value. The clone-to-client RPCs copy target_seconds. The P24.5 edit
-- RPC accepts duration_seconds and keeps the stored value when a set leaves the key out (an
-- older app editing a timed workout). Client stats leave timed sets out of volume.
-- Rollback: supabase/rollbacks/p27_3_rollback.sql

alter table public.routine_exercises
  add column target_seconds integer,
  add constraint routine_exercises_target_seconds_check check (target_seconds is null or target_seconds between 1 and 86400);

alter table public.session_sets
  add column duration_seconds integer,
  add constraint session_sets_duration_seconds_check check (duration_seconds is null or duration_seconds between 0 and 86400);

CREATE OR REPLACE FUNCTION public.clone_routine_to_client(p_routine_id uuid, p_client_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_src public.routines;
  v_new uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_src from public.routines
   where id = p_routine_id and user_id = v_uid and is_template;
  if not found then
    raise exception 'Template not found' using errcode = 'P0002';
  end if;
  if not private.is_active_trainer_of(p_client_id) then
    raise exception 'Not one of your active clients' using errcode = '42501';
  end if;

  insert into public.routines (name, user_id, plan_id, "order", notes)
  values (v_src.name, p_client_id, null, v_src."order", v_src.notes)
  returning id into v_new;

  insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max, notes, superset_group, target_seconds)
  select v_new, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max, re.notes, re.superset_group, re.target_seconds
    from public.routine_exercises re
   where re.routine_id = v_src.id;

  return v_new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.clone_plan_to_client(p_plan_id uuid, p_client_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_src public.plans;
  v_new_plan uuid;
  v_routine public.routines;
  v_new_routine uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_src from public.plans
   where id = p_plan_id and user_id = v_uid and is_template;
  if not found then
    raise exception 'Template not found' using errcode = 'P0002';
  end if;
  if not private.is_active_trainer_of(p_client_id) then
    raise exception 'Not one of your active clients' using errcode = '42501';
  end if;

  insert into public.plans (name, user_id)
  values (v_src.name, p_client_id)
  returning id into v_new_plan;

  for v_routine in
    select * from public.routines where plan_id = v_src.id and user_id = v_uid order by "order", created_at
  loop
    insert into public.routines (name, user_id, plan_id, "order", notes)
    values (v_routine.name, p_client_id, v_new_plan, v_routine."order", v_routine.notes)
    returning id into v_new_routine;

    insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max, notes, superset_group, target_seconds)
    select v_new_routine, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max, re.notes, re.superset_group, re.target_seconds
      from public.routine_exercises re
     where re.routine_id = v_routine.id;
  end loop;

  return v_new_plan;
end;
$function$;

-- p_exercises sets may now carry "duration_seconds": n|null (P27.3); otherwise as in P24.5
create or replace function public.edit_finished_session(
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
  v_duration integer;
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
      v_duration := (v_set->>'duration_seconds')::integer;

      update public.session_sets
         set weight_kg = v_weight,
             reps = v_reps,
             rpe = (v_set->>'rpe')::numeric,
             set_type = coalesce(v_set->>'set_type', 'normal'),
             is_completed = coalesce((v_set->>'is_completed')::boolean, false),
             -- An app from before P27.3 doesn't send the key: keep the stored seconds
             duration_seconds = case when v_set ? 'duration_seconds' then v_duration else duration_seconds end,
             set_number = v_number
       where id = (v_set->>'id')::uuid and session_exercise_id = v_ex_id;
      if not found then
        -- A set added while editing (an id used anywhere else fails on the primary key)
        insert into public.session_sets (id, session_exercise_id, weight_kg, reps, rpe, set_type, is_completed, set_number, duration_seconds)
        values ((v_set->>'id')::uuid, v_ex_id, v_weight, v_reps, (v_set->>'rpe')::numeric,
                coalesce(v_set->>'set_type', 'normal'), coalesce((v_set->>'is_completed')::boolean, false), v_number, v_duration);
      end if;
    end loop;
  end loop;
end;
$function$;

create or replace function public.get_trainer_client_stats()
 returns table(
   client_id uuid,
   last_workout_at timestamp with time zone,
   workouts_last_7_days integer,
   plans_count integer,
   volume_last_7_days numeric
 )
 language sql
 stable
 set search_path to ''
as $function$
  select tc.client_id,
         (select max(ws.started_at) from public.workout_sessions ws
           where ws.user_id = tc.client_id and ws.finished_at is not null),
         (select count(*)::int from public.workout_sessions ws
           where ws.user_id = tc.client_id and ws.finished_at is not null
             and ws.started_at >= now() - interval '7 days'),
         (select count(*)::int from public.plans p
           where p.user_id = tc.client_id and not p.is_template),
         (select coalesce(sum(ss.weight_kg * ss.reps), 0)
            from public.workout_sessions ws
            join public.session_exercises se on se.session_id = ws.id
            join public.session_sets ss on ss.session_exercise_id = se.id
           where ws.user_id = tc.client_id and ws.finished_at is not null
             and ws.started_at >= now() - interval '7 days'
             and ss.is_completed
             and ss.set_type <> 'warmup'
             and ss.duration_seconds is null)
    from public.trainer_clients tc
   where tc.trainer_id = (select auth.uid())
     and tc.status = 'active'
     and tc.client_id is not null;
$function$;
