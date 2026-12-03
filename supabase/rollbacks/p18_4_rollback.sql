-- Rollback for P18.4 (NOT applied automatically). Restores the P16.1/P18.1 owner-or-active-trainer
-- rules on plans/routines/routine_exercises/sessions and the RPCs without ended_at.
begin;

-- plans / routines / routine_exercises
drop policy if exists plans_select on public.plans;
drop policy if exists plans_insert on public.plans;
drop policy if exists plans_update on public.plans;
drop policy if exists plans_delete on public.plans;
create policy plans_owner_or_trainer on public.plans for all to authenticated
  using ((user_id = (select auth.uid())) or private.is_active_trainer_of(user_id))
  with check ((user_id = (select auth.uid())) or private.is_active_trainer_of(user_id));

drop policy if exists routines_select on public.routines;
drop policy if exists routines_insert on public.routines;
drop policy if exists routines_update on public.routines;
drop policy if exists routines_delete on public.routines;
create policy routines_owner_or_trainer on public.routines for all to authenticated
  using ((user_id = (select auth.uid())) or private.is_active_trainer_of(user_id))
  with check ((user_id = (select auth.uid())) or private.is_active_trainer_of(user_id));

drop policy if exists routine_exercises_select on public.routine_exercises;
drop policy if exists routine_exercises_insert on public.routine_exercises;
drop policy if exists routine_exercises_update on public.routine_exercises;
drop policy if exists routine_exercises_delete on public.routine_exercises;
create policy routine_exercises_owner_or_trainer on public.routine_exercises for all to authenticated
  using (exists (select 1 from public.routines r where r.id = routine_exercises.routine_id
    and ((r.user_id = (select auth.uid())) or private.is_active_trainer_of(r.user_id))))
  with check (exists (select 1 from public.routines r where r.id = routine_exercises.routine_id
    and ((r.user_id = (select auth.uid())) or private.is_active_trainer_of(r.user_id))));

-- sessions read
drop policy if exists workout_sessions_select on public.workout_sessions;
create policy workout_sessions_select on public.workout_sessions for select to authenticated
  using ((user_id = (select auth.uid())) or private.is_active_trainer_of(user_id));
drop policy if exists session_exercises_select on public.session_exercises;
create policy session_exercises_select on public.session_exercises for select to authenticated
  using (exists (select 1 from public.workout_sessions ws where ws.id = session_exercises.session_id
    and ((ws.user_id = (select auth.uid())) or private.is_active_trainer_of(ws.user_id))));
drop policy if exists session_sets_select on public.session_sets;
create policy session_sets_select on public.session_sets for select to authenticated
  using (exists (select 1 from public.session_exercises se join public.workout_sessions ws on ws.id = se.session_id
    where se.id = session_sets.session_exercise_id
    and ((ws.user_id = (select auth.uid())) or private.is_active_trainer_of(ws.user_id))));

-- plan filing back to same-owner only (P18.1)
create or replace function private.enforce_routine_plan_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.plan_id is not null and not exists (
    select 1 from public.plans p where p.id = new.plan_id and p.user_id = new.user_id
  ) then
    raise exception 'plan must belong to the routine owner' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop function if exists private.is_active_link(uuid, uuid);
drop function if exists private.is_linked_trainer_of(uuid);
drop function if exists private.can_trainer_read_session(uuid, timestamptz);

-- RPCs: restore the P17.2 bodies (see 20261201200746_p17_2_trainer_invite_rpcs.sql), then drop the column.
create or replace function public.archive_trainer_link(p_link_id uuid)
returns public.trainer_clients language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  update public.trainer_clients set status = 'archived'
   where id = p_link_id and (trainer_id = v_uid or client_id = v_uid) and status <> 'archived'
  returning * into v_row;
  if not found then
    raise exception 'Link not found' using errcode = 'P0002';
  end if;
  return v_row;
end;
$$;
create or replace function public.accept_trainer_invite(p_invite_id uuid default null, p_code text default null)
returns public.trainer_clients
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
  v_invite public.trainer_clients;
  v_existing public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if (p_invite_id is null) = (p_code is null) then
    raise exception 'Provide either an invite id or a code' using errcode = '22023';
  end if;

  if p_code is not null then
    select * into v_invite from public.trainer_clients
     where invite_code = upper(trim(p_code)) for update;
  else
    select * into v_invite from public.trainer_clients
     where id = p_invite_id for update;
  end if;

  if not found or v_invite.status <> 'pending' or v_invite.client_id is not null then
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;
  if v_invite.trainer_id = v_uid then
    raise exception 'You cannot accept your own invite' using errcode = '22023';
  end if;
  if v_invite.invite_email is not null then
    if v_my_email is null or v_invite.invite_email <> v_my_email then
      raise exception 'This invite was sent to a different email address' using errcode = '42501';
    end if;
  elsif p_code is null then
    -- Link invites can only be accepted with their code
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;

  -- Already linked to this trainer (active, pending-with-client or archived)? Reuse that link.
  select * into v_existing from public.trainer_clients
   where trainer_id = v_invite.trainer_id and client_id = v_uid
   for update;
  if found then
    update public.trainer_clients set status = 'active'
     where id = v_existing.id
     returning * into v_existing;
    delete from public.trainer_clients where id = v_invite.id;
    return v_existing;
  end if;

  update public.trainer_clients
     set client_id = v_uid, status = 'active'
   where id = v_invite.id
   returning * into v_invite;
  return v_invite;
end;
$$;

alter table public.trainer_clients drop column if exists ended_at;
commit;
