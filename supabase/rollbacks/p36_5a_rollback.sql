-- Rollback for 20261218151742_p36_5a_gym_templates (emergency use only; normally fix forward).
-- Gym templates become unreachable (no policy reads them): delete them first if they shouldn't linger
-- (delete from public.routines where is_template and org_id is not null and user_id is null; same for plans).
-- Copies already assigned to members stay: they're ordinary gym plans (P36.4a).
-- Roll back the app that calls clone_gym_*_to_member first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261218151742';

begin;

drop function public.clone_gym_plan_to_member(uuid, uuid);
drop function public.clone_gym_routine_to_member(uuid, uuid);

drop policy plans_select_gym_template on public.plans;
drop policy plans_insert_gym_template on public.plans;
drop policy plans_update_gym_template on public.plans;
drop policy plans_delete_gym_template_owner on public.plans;
drop policy routines_select_gym_template on public.routines;
drop policy routines_insert_gym_template on public.routines;
drop policy routines_update_gym_template on public.routines;
drop policy routines_delete_gym_template_owner on public.routines;
drop policy routine_exercises_insert_gym_template on public.routine_exercises;
drop policy routine_exercises_update_gym_template on public.routine_exercises;
drop policy routine_exercises_delete_gym_template on public.routine_exercises;

create or replace function private.guard_org_rows()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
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
    raise exception 'Gym templates are not supported yet' using errcode = '22023';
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
       and p.user_id = new.user_id
       and p.is_template = new.is_template
       and p.org_id is not distinct from new.org_id
       and (new.org_id is not null or coalesce(p.created_by, p.user_id) = coalesce(new.created_by, new.user_id))
  ) then
    raise exception 'plan must belong to the routine owner and author' using errcode = '42501';
  end if;
  return new;
end;
$function$;

commit;
