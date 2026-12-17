-- P36.4a: gym plans and routines in the database (Epic 36, rules 10-13, 15, 17).
-- A gym plan or routine is a row in the member's account (user_id = member) marked with org_id.
-- Shared pool: any of the gym's staff reads, writes and edits a current member's gym plans and
-- routines; only the owner deletes them. The member reads them (also after leaving, rule 17) but,
-- as with a coach's plan, can't edit them. Staff keep read-only access after the member leaves.
--
-- Additive only for everything that exists today (org_id is null on every current row):
--   * new nullable org_id columns, with a guard trigger (immutable; only gym staff set it);
--   * NEW permissive policies, OR'd with the existing ones, all scoped to org_id is not null;
--   * enforce_routine_plan_owner: a routine and its plan must now also share org_id (always true
--     today), and for gym rows the authors may differ (the shared pool); personal rows still need
--     the same author;
--   * guard_exercise_reference: one extra allowance for gym routines (custom exercises of the
--     gym's staff or of the member). The personal-coach helpers are untouched.
-- Personal coaching is pinned by 23_no_org_baseline_test.
-- Rollback: supabase/rollbacks/p36_4a_rollback.sql

alter table public.plans add column org_id uuid references public.organizations(id);
alter table public.routines add column org_id uuid references public.organizations(id);
create index idx_plans_org_id on public.plans using btree (org_id) where org_id is not null;
create index idx_routines_org_id on public.routines using btree (org_id) where org_id is not null;

-- Staff of the gym, and p_member is (or was) a member there: read access survives leaving
create function private.is_org_staff_of_member_ever(p_member uuid, p_org uuid)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select private.is_org_staff(p_org) and exists (select 1 from public.organization_members m
    where m.org_id = p_org and m.user_id = p_member and m.role = 'member');
$function$;
revoke all on function private.is_org_staff_of_member_ever(uuid, uuid) from public, anon;
grant execute on function private.is_org_staff_of_member_ever(uuid, uuid) to authenticated;

-- org_id is set once, by the gym's staff, on a current member's row; never on a template (P36.5)
create function private.guard_org_rows()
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
revoke all on function private.guard_org_rows() from public, anon, authenticated;

create trigger plans_guard_org before insert or update on public.plans
  for each row execute function private.guard_org_rows();
create trigger routines_guard_org before insert or update on public.routines
  for each row execute function private.guard_org_rows();

-- A routine and its plan share owner, template flag and gym. Personal rows also share the author
-- (unchanged); gym rows may have different authors: any gym coach can file into any gym plan.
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

-- Custom exercises in a gym routine: also those of the gym's staff and of the member it's for
CREATE OR REPLACE FUNCTION private.guard_exercise_reference()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  -- P36.4a: a gym routine may use the gym's coaches' or its member's custom exercises. Nested,
  -- because workout rows (session_exercises) share this function and have no routine_id.
  if tg_table_name = 'routine_exercises' then
    if exists (
      select 1 from public.routines r
       where r.id = new.routine_id
         and r.org_id is not null
         and private.is_org_staff(r.org_id)
         and (r.user_id = v_owner or exists (select 1 from public.organization_members m
               where m.org_id = r.org_id and m.user_id = v_owner and m.status = 'active' and m.role in ('owner', 'coach')))
    ) then
      return new;
    end if;
  end if;
  -- Same answer as for a missing exercise: nothing to learn by probing ids
  raise exception 'Exercise not found' using errcode = '42501';
end;
$function$;

-- Plans: new policies only, each for gym rows
create policy plans_select_gym_staff on public.plans as permissive for select to authenticated
  using ((org_id is not null) and private.is_org_staff_of_member_ever(user_id, org_id));
create policy plans_select_own_gym on public.plans as permissive for select to authenticated
  using ((org_id is not null) and (user_id = (select auth.uid())));
create policy plans_insert_gym on public.plans as permissive for insert to authenticated
  with check ((org_id is not null) and private.is_org_staff_of_member(user_id, org_id));
create policy plans_update_gym on public.plans as permissive for update to authenticated
  using ((org_id is not null) and private.is_org_staff_of_member(user_id, org_id))
  with check ((org_id is not null) and private.is_org_staff_of_member(user_id, org_id));
create policy plans_delete_gym_owner on public.plans as permissive for delete to authenticated
  using ((org_id is not null) and private.is_org_owner(org_id) and private.is_org_staff_of_member_ever(user_id, org_id));

-- Routines: the same
create policy routines_select_gym_staff on public.routines as permissive for select to authenticated
  using ((org_id is not null) and private.is_org_staff_of_member_ever(user_id, org_id));
create policy routines_select_own_gym on public.routines as permissive for select to authenticated
  using ((org_id is not null) and (user_id = (select auth.uid())));
create policy routines_insert_gym on public.routines as permissive for insert to authenticated
  with check ((org_id is not null) and private.is_org_staff_of_member(user_id, org_id));
create policy routines_update_gym on public.routines as permissive for update to authenticated
  using ((org_id is not null) and private.is_org_staff_of_member(user_id, org_id))
  with check ((org_id is not null) and private.is_org_staff_of_member(user_id, org_id));
create policy routines_delete_gym_owner on public.routines as permissive for delete to authenticated
  using ((org_id is not null) and private.is_org_owner(org_id) and private.is_org_staff_of_member_ever(user_id, org_id));

-- A gym routine's exercises: any of the staff edits them (saving a routine replaces its rows).
-- Reading already follows the routine (routine_exercises_select is an EXISTS on routines).
create policy routine_exercises_insert_gym on public.routine_exercises as permissive for insert to authenticated
  with check (exists (select 1 from public.routines r
    where r.id = routine_exercises.routine_id and r.org_id is not null and private.is_org_staff_of_member(r.user_id, r.org_id)));
create policy routine_exercises_update_gym on public.routine_exercises as permissive for update to authenticated
  using (exists (select 1 from public.routines r
    where r.id = routine_exercises.routine_id and r.org_id is not null and private.is_org_staff_of_member(r.user_id, r.org_id)))
  with check (exists (select 1 from public.routines r
    where r.id = routine_exercises.routine_id and r.org_id is not null and private.is_org_staff_of_member(r.user_id, r.org_id)));
create policy routine_exercises_delete_gym on public.routine_exercises as permissive for delete to authenticated
  using (exists (select 1 from public.routines r
    where r.id = routine_exercises.routine_id and r.org_id is not null and private.is_org_staff_of_member(r.user_id, r.org_id)));
