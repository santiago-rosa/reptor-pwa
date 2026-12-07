-- P20.1: coaching notes on routines and on each routine exercise (Epic 20).
--
-- Expand-only: two nullable columns. The app in production never selects them by name (it
-- uses `*`) and never writes them, so it keeps working. Old app versions that rewrite a
-- routine's exercise rows on save drop exercise notes; acceptable because the PWA updates
-- itself on the next open, and coach-authored routines are edited only by the coach (ADR 14).
--
-- The clone-to-client RPCs list their columns, so they are replaced to copy notes too;
-- otherwise a template's cues would be lost on assignment. Bodies are otherwise unchanged
-- (still SECURITY INVOKER, so RLS decides; ADR 17). Grants on a replaced function are kept.
-- Rollback: supabase/rollbacks/p20_1_rollback.sql

alter table public.routines add column notes text;
alter table public.routine_exercises add column notes text;

alter table public.routines
  add constraint routines_notes_length check (notes is null or char_length(notes) <= 2000);
alter table public.routine_exercises
  add constraint routine_exercises_notes_length check (notes is null or char_length(notes) <= 2000);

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

  insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max, notes)
  select v_new, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max, re.notes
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

    insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max, notes)
    select v_new_routine, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max, re.notes
      from public.routine_exercises re
     where re.routine_id = v_routine.id;
  end loop;

  return v_new_plan;
end;
$function$;
