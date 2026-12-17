-- Rollback for 20261217220234_p36_4a_gym_plans (emergency use only; normally fix forward).
-- Gym plans and routines lose their gym marker: delete them first if they shouldn't survive as
-- plain rows in the members' accounts (select * from public.plans where org_id is not null).
-- Only valid while no later Epic 36 migration depends on this one.
-- Roll back the app that sends or filters org_id first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261217220234';

begin;

drop policy plans_select_gym_staff on public.plans;
drop policy plans_select_own_gym on public.plans;
drop policy plans_insert_gym on public.plans;
drop policy plans_update_gym on public.plans;
drop policy plans_delete_gym_owner on public.plans;
drop policy routines_select_gym_staff on public.routines;
drop policy routines_select_own_gym on public.routines;
drop policy routines_insert_gym on public.routines;
drop policy routines_update_gym on public.routines;
drop policy routines_delete_gym_owner on public.routines;
drop policy routine_exercises_insert_gym on public.routine_exercises;
drop policy routine_exercises_update_gym on public.routine_exercises;
drop policy routine_exercises_delete_gym on public.routine_exercises;

drop trigger routines_guard_org on public.routines;
drop trigger plans_guard_org on public.plans;
drop function private.guard_org_rows();
drop function private.is_org_staff_of_member_ever(uuid, uuid);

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
       and coalesce(p.created_by, p.user_id) = coalesce(new.created_by, new.user_id)
       and p.is_template = new.is_template
  ) then
    raise exception 'plan must belong to the routine owner and author' using errcode = '42501';
  end if;
  return new;
end;
$function$;

create or replace function private.guard_exercise_reference()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_owner uuid;
begin
  if v_uid is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.exercise_id is not distinct from old.exercise_id then
    return new; -- offline re-syncs rewrite the same row
  end if;
  select e.created_by into v_owner from public.exercises e where e.id = new.exercise_id;
  if not found then
    return new; -- the foreign key reports it
  end if;
  if v_owner is null or v_owner = v_uid or private.is_linked_with(v_owner) then
    return new;
  end if;
  -- Same answer as for a missing exercise: nothing to learn by probing ids
  raise exception 'Exercise not found' using errcode = '42501';
end;
$function$;

drop index public.idx_routines_org_id;
drop index public.idx_plans_org_id;
alter table public.routines drop column org_id;
alter table public.plans drop column org_id;

commit;
