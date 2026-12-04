-- Rollback for P18.2 (NOT applied automatically). Removes templates and the clone RPCs and
-- restores the P18.4 definitions. Deletes every template plan/routine first (their
-- client copies are ordinary rows and stay).
begin;

drop function if exists public.clone_plan_to_client(uuid, uuid);
drop function if exists public.clone_routine_to_client(uuid, uuid);

-- P18.4 read policies (no template exclusion)
drop policy if exists plans_select on public.plans;
create policy plans_select on public.plans for select to authenticated
  using (
    ((created_by is null or created_by = user_id or private.is_active_link(created_by, user_id))
      and (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id)))
    or (created_by = (select auth.uid()) and private.is_linked_trainer_of(user_id))
  );
drop policy if exists routines_select on public.routines;
create policy routines_select on public.routines for select to authenticated
  using (
    ((created_by is null or created_by = user_id or private.is_active_link(created_by, user_id))
      and (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id)))
    or (created_by = (select auth.uid()) and private.is_linked_trainer_of(user_id))
  );

-- P18.4 plan filing
create or replace function private.enforce_routine_plan_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.plan_id is not null and not exists (
    select 1 from public.plans p
     where p.id = new.plan_id
       and p.user_id = new.user_id
       and coalesce(p.created_by, p.user_id) = coalesce(new.created_by, new.user_id)
  ) then
    raise exception 'plan must belong to the routine owner and author' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- P16.1 attribution (without the is_template guard)
create or replace function private.enforce_attribution()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is not null then
      new.created_by := (select auth.uid());
    end if;
  elsif tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    if new.user_id is distinct from old.user_id then
      raise exception 'user_id cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

delete from public.routines where is_template;
delete from public.plans where is_template;
alter table public.routines drop constraint if exists routines_template_self_authored;
alter table public.plans drop constraint if exists plans_template_self_authored;
alter table public.routines drop column if exists is_template;
alter table public.plans drop column if exists is_template;
commit;
