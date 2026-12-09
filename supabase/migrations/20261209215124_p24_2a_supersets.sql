-- P24.2a: supersets. Exercises in a routine or a workout can be grouped so they're done
-- alternately (see ADR 32). Data only: the builder and workout UI come in P24.2b.
--
-- Model: superset_group on routine_exercises and session_exercises. Null = a standalone
-- exercise. Exercises of the same routine/workout that are next to each other (by order_index)
-- and share a value form one superset; the app keeps groups contiguous and numbered 1..n.
-- The database only bounds the value: a cross-row "contiguous" rule would need a trigger, and
-- a bad grouping can't leak or corrupt anything (it only changes how the app draws the list).
--
-- Expand-only: the app in production never sends superset_group, so its rows get null. Session
-- re-syncs (upserts) keep the stored value. One known edge: a routine edited in an older app is
-- saved by delete + re-insert, so it loses its grouping. That's acceptable: that app can't show
-- supersets anyway, and the coach can re-link them.
--
-- The clone-to-client RPCs (ADR 17) now copy the grouping; otherwise unchanged from P20.1.
-- Rollback: supabase/rollbacks/p24_2a_rollback.sql

alter table public.routine_exercises
  add column superset_group smallint,
  add constraint routine_exercises_superset_group_check check (superset_group is null or superset_group between 1 and 100);

alter table public.session_exercises
  add column superset_group smallint,
  add constraint session_exercises_superset_group_check check (superset_group is null or superset_group between 1 and 100);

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

  insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max, notes, superset_group)
  select v_new, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max, re.notes, re.superset_group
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

    insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max, notes, superset_group)
    select v_new_routine, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max, re.notes, re.superset_group
      from public.routine_exercises re
     where re.routine_id = v_routine.id;
  end loop;

  return v_new_plan;
end;
$function$;
