-- Rollback for 20261207230228_p20_1_coaching_notes (emergency use only; normally fix forward).
-- Restores the clone RPCs without notes, then drops the notes columns (their data is lost).
-- Afterwards delete the history row so the pipeline doesn't think it's applied:
--   delete from supabase_migrations.schema_migrations where version = '20261207230228';

begin;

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

  insert into public.routines (name, user_id, plan_id, "order")
  values (v_src.name, p_client_id, null, v_src."order")
  returning id into v_new;

  insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max)
  select v_new, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max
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
    insert into public.routines (name, user_id, plan_id, "order")
    values (v_routine.name, p_client_id, v_new_plan, v_routine."order")
    returning id into v_new_routine;

    insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max)
    select v_new_routine, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max
      from public.routine_exercises re
     where re.routine_id = v_routine.id;
  end loop;

  return v_new_plan;
end;
$function$;

alter table public.routine_exercises drop constraint routine_exercises_notes_length;
alter table public.routines drop constraint routines_notes_length;
alter table public.routine_exercises drop column notes;
alter table public.routines drop column notes;

commit;
