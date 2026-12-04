-- P18.2: trainer template library & clone-to-client.
-- Templates are plans/routines in the trainer's own account with is_template = true.
-- They never show in anyone's athlete library, and cloning deep-copies them into a
-- client's account as ordinary (coach-authored) items.

-- 1. Flag ----------------------------------------------------------------------------
alter table public.plans    add column if not exists is_template boolean not null default false;
alter table public.routines add column if not exists is_template boolean not null default false;

-- A template is always the author's own item (never written into someone else's account).
-- CHECK runs after the BEFORE triggers, so created_by is already stamped.
alter table public.plans
  add constraint plans_template_self_authored check (not is_template or created_by = user_id);
alter table public.routines
  add constraint routines_template_self_authored check (not is_template or created_by = user_id);

-- 2. is_template is immutable (like user_id / created_by) -----------------------------
create or replace function private.enforce_attribution()
returns trigger
language plpgsql
set search_path = ''
as $$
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
    if new.is_template is distinct from old.is_template then
      raise exception 'is_template cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- 3. Plan filing: same owner, same author, and same kind (template vs. library) -------
create or replace function private.enforce_routine_plan_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- 4. Read: a trainer's templates are private, even from that trainer's own coach -----
drop policy if exists plans_select on public.plans;
create policy plans_select on public.plans
  for select to authenticated
  using (
    (
      (created_by is null or created_by = user_id or private.is_active_link(created_by, user_id))
      and (user_id = (select auth.uid()) or (private.is_active_trainer_of(user_id) and not is_template))
    )
    or (created_by = (select auth.uid()) and private.is_linked_trainer_of(user_id))
  );

drop policy if exists routines_select on public.routines;
create policy routines_select on public.routines
  for select to authenticated
  using (
    (
      (created_by is null or created_by = user_id or private.is_active_link(created_by, user_id))
      and (user_id = (select auth.uid()) or (private.is_active_trainer_of(user_id) and not is_template))
    )
    or (created_by = (select auth.uid()) and private.is_linked_trainer_of(user_id))
  );

-- 5. Clone RPCs ------------------------------------------------------------------------
-- SECURITY INVOKER: RLS stays the authorization (the caller must own the template and
-- be an active trainer of the client). They exist so each deep copy is one transaction.
create or replace function public.clone_routine_to_client(p_routine_id uuid, p_client_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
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
$$;

create or replace function public.clone_plan_to_client(p_plan_id uuid, p_client_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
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
$$;

revoke all on function public.clone_routine_to_client(uuid, uuid) from public, anon;
revoke all on function public.clone_plan_to_client(uuid, uuid) from public, anon;
grant execute on function public.clone_routine_to_client(uuid, uuid) to authenticated;
grant execute on function public.clone_plan_to_client(uuid, uuid) to authenticated;
