-- P36.5a: gym templates (Epic 36, rule 11; decided 2026-12-18: owned by the gym).
-- A gym template is a plan or routine with is_template = true, org_id = the gym and user_id = null:
-- it lives in no person's account, so it survives an owner change and a coach leaving. Every coach
-- of the gym reads, writes and edits the gym's templates; only the owner deletes them; members
-- never see them. Assigning copies a template into a current member's gym plans
-- (clone_gym_plan_to_member / clone_gym_routine_to_member). Personal and gym templates never mix:
-- the personal clone RPCs only take the caller's own templates, the gym ones only gym templates.
--
-- Additive only for everything that exists today:
--   * guard_org_rows now accepts gym templates (owner-less, written by the gym's staff); gym rows
--     for a member are checked exactly as before;
--   * enforce_routine_plan_owner compares user_id with IS NOT DISTINCT FROM, so a template routine
--     can be filed into a template plan (both user_id null); identical for every row that has one;
--   * NEW policies only, scoped to gym templates.
-- Rollback: supabase/rollbacks/p36_5a_rollback.sql

-- Gym rows: a member's (P36.4a, unchanged) or the gym's own templates (owner-less)
CREATE OR REPLACE FUNCTION private.guard_org_rows()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'UPDATE' then
    if new.org_id is distinct from old.org_id then
      raise exception 'org_id cannot be changed' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.org_id is null or (select auth.uid()) is null then
    return new;
  end if;
  if new.is_template then
    if new.user_id is not null then
      raise exception 'A gym template belongs to the gym, not to a person' using errcode = '22023';
    end if;
    if not private.is_org_staff(new.org_id) then
      raise exception 'Only the gym''s staff can write gym plans' using errcode = '42501';
    end if;
    return new;
  end if;
  if not private.is_org_staff_of_member(new.user_id, new.org_id) then
    raise exception 'Only the gym''s staff can write gym plans' using errcode = '42501';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.enforce_routine_plan_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.plan_id is not null and not exists (
    select 1 from public.plans p
     where p.id = new.plan_id
       and p.user_id is not distinct from new.user_id
       and p.is_template = new.is_template
       and p.org_id is not distinct from new.org_id
       and (new.org_id is not null or coalesce(p.created_by, p.user_id) = coalesce(new.created_by, new.user_id))
  ) then
    raise exception 'plan must belong to the routine owner and author' using errcode = '42501';
  end if;
  return new;
end;
$function$;

-- The gym's staff and its templates
create policy plans_select_gym_template on public.plans as permissive for select to authenticated
  using ((org_id is not null) and is_template and private.is_org_staff(org_id));
create policy plans_insert_gym_template on public.plans as permissive for insert to authenticated
  with check ((org_id is not null) and is_template and (user_id is null) and private.is_org_staff(org_id));
create policy plans_update_gym_template on public.plans as permissive for update to authenticated
  using ((org_id is not null) and is_template and private.is_org_staff(org_id))
  with check ((org_id is not null) and is_template and (user_id is null) and private.is_org_staff(org_id));
create policy plans_delete_gym_template_owner on public.plans as permissive for delete to authenticated
  using ((org_id is not null) and is_template and private.is_org_owner(org_id));

create policy routines_select_gym_template on public.routines as permissive for select to authenticated
  using ((org_id is not null) and is_template and private.is_org_staff(org_id));
create policy routines_insert_gym_template on public.routines as permissive for insert to authenticated
  with check ((org_id is not null) and is_template and (user_id is null) and private.is_org_staff(org_id));
create policy routines_update_gym_template on public.routines as permissive for update to authenticated
  using ((org_id is not null) and is_template and private.is_org_staff(org_id))
  with check ((org_id is not null) and is_template and (user_id is null) and private.is_org_staff(org_id));
create policy routines_delete_gym_template_owner on public.routines as permissive for delete to authenticated
  using ((org_id is not null) and is_template and private.is_org_owner(org_id));

create policy routine_exercises_insert_gym_template on public.routine_exercises as permissive for insert to authenticated
  with check (exists (select 1 from public.routines r
    where r.id = routine_exercises.routine_id and r.org_id is not null and r.is_template and private.is_org_staff(r.org_id)));
create policy routine_exercises_update_gym_template on public.routine_exercises as permissive for update to authenticated
  using (exists (select 1 from public.routines r
    where r.id = routine_exercises.routine_id and r.org_id is not null and r.is_template and private.is_org_staff(r.org_id)))
  with check (exists (select 1 from public.routines r
    where r.id = routine_exercises.routine_id and r.org_id is not null and r.is_template and private.is_org_staff(r.org_id)));
create policy routine_exercises_delete_gym_template on public.routine_exercises as permissive for delete to authenticated
  using (exists (select 1 from public.routines r
    where r.id = routine_exercises.routine_id and r.org_id is not null and r.is_template and private.is_org_staff(r.org_id)));

-- Assigning: a deep copy of a gym template into a current member's gym plans, credited to the
-- coach who assigns it. SECURITY INVOKER like the personal clones: the caller's own access rules
-- and guard_org_rows decide (staff of this gym, a current member of it).
create function public.clone_gym_routine_to_member(p_routine_id uuid, p_member_id uuid)
 returns uuid
 language plpgsql
 set search_path to ''
as $function$
declare
  v_src public.routines;
  v_new uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_src from public.routines
   where id = p_routine_id and is_template and org_id is not null and user_id is null;
  if not found then
    raise exception 'Template not found' using errcode = 'P0002';
  end if;
  if not private.is_org_staff_of_member(p_member_id, v_src.org_id) then
    raise exception 'Not a current member of this gym' using errcode = '42501';
  end if;

  insert into public.routines (name, user_id, org_id, plan_id, "order", notes)
  values (v_src.name, p_member_id, v_src.org_id, null, v_src."order", v_src.notes)
  returning id into v_new;

  insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max, notes, superset_group, target_seconds)
  select v_new, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max, re.notes, re.superset_group, re.target_seconds
    from public.routine_exercises re
   where re.routine_id = v_src.id;

  return v_new;
end;
$function$;
revoke all on function public.clone_gym_routine_to_member(uuid, uuid) from public, anon;
grant execute on function public.clone_gym_routine_to_member(uuid, uuid) to authenticated, service_role;

create function public.clone_gym_plan_to_member(p_plan_id uuid, p_member_id uuid)
 returns uuid
 language plpgsql
 set search_path to ''
as $function$
declare
  v_src public.plans;
  v_new_plan uuid;
  v_routine public.routines;
  v_new_routine uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_src from public.plans
   where id = p_plan_id and is_template and org_id is not null and user_id is null;
  if not found then
    raise exception 'Template not found' using errcode = 'P0002';
  end if;
  if not private.is_org_staff_of_member(p_member_id, v_src.org_id) then
    raise exception 'Not a current member of this gym' using errcode = '42501';
  end if;

  insert into public.plans (name, user_id, org_id)
  values (v_src.name, p_member_id, v_src.org_id)
  returning id into v_new_plan;

  for v_routine in
    select * from public.routines
     where plan_id = v_src.id and is_template and org_id = v_src.org_id and user_id is null
     order by "order", created_at
  loop
    insert into public.routines (name, user_id, org_id, plan_id, "order", notes)
    values (v_routine.name, p_member_id, v_src.org_id, v_new_plan, v_routine."order", v_routine.notes)
    returning id into v_new_routine;

    insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max, notes, superset_group, target_seconds)
    select v_new_routine, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max, re.notes, re.superset_group, re.target_seconds
      from public.routine_exercises re
     where re.routine_id = v_routine.id;
  end loop;

  return v_new_plan;
end;
$function$;
revoke all on function public.clone_gym_plan_to_member(uuid, uuid) from public, anon;
grant execute on function public.clone_gym_plan_to_member(uuid, uuid) to authenticated, service_role;
