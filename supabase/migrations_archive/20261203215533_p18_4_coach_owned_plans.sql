-- P18.4: coach-owned plans & retained history (ADR 14, ADR 15).
-- The coach owns what they wrote; the client owns what they did.
--
-- An item (plan/routine) with owner U and author A is "live" when
--   A is null (legacy) or A = U (self-authored) or A is currently an active trainer of U.
-- Live items are what the client sees, and what any active coach of that client sees.
-- An author additionally sees (and may delete) their own items for any client they are
-- or were linked to, so a coach can clean up after unlink.

-- 1. Link end date ---------------------------------------------------------------
alter table public.trainer_clients add column if not exists ended_at timestamptz;

update public.trainer_clients
   set ended_at = updated_at
 where status = 'archived' and ended_at is null;

create or replace function public.archive_trainer_link(p_link_id uuid)
returns public.trainer_clients
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  update public.trainer_clients
     set status = 'archived', ended_at = now()
   where id = p_link_id
     and (trainer_id = v_uid or client_id = v_uid)
     and status <> 'archived'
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
  -- Re-linking clears ended_at, so the coach sees the full history again (ADR 15).
  select * into v_existing from public.trainer_clients
   where trainer_id = v_invite.trainer_id and client_id = v_uid
   for update;
  if found then
    update public.trainer_clients set status = 'active', ended_at = null
     where id = v_existing.id
     returning * into v_existing;
    delete from public.trainer_clients where id = v_invite.id;
    return v_existing;
  end if;

  update public.trainer_clients
     set client_id = v_uid, status = 'active', ended_at = null
   where id = v_invite.id
   returning * into v_invite;
  return v_invite;
end;
$$;

-- 2. Helpers (private schema: not exposed through the API) --------------------------
-- Is p_trainer currently an active trainer of p_client? SECURITY DEFINER so a coach can
-- evaluate a co-coach's link (trainer_clients RLS hides it from them).
create or replace function private.is_active_link(p_trainer uuid, p_client uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = p_trainer
       and tc.client_id = p_client
       and tc.status = 'active'
  );
$$;

-- Am I (auth.uid()) an active or former (archived) trainer of p_client?
create or replace function private.is_linked_trainer_of(p_client uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and tc.status in ('active', 'archived')
  );
$$;

-- May I (as a trainer) read p_client's session started at p_started_at?
-- Active link: everything. Archived link: only sessions started before the unlink date.
create or replace function private.can_trainer_read_session(p_client uuid, p_started_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and (
         tc.status = 'active'
         or (tc.status = 'archived' and tc.ended_at is not null and p_started_at < tc.ended_at)
       )
  );
$$;

revoke all on function private.is_active_link(uuid, uuid) from public, anon;
revoke all on function private.is_linked_trainer_of(uuid) from public, anon;
revoke all on function private.can_trainer_read_session(uuid, timestamptz) from public, anon;
grant execute on function private.is_active_link(uuid, uuid) to authenticated;
grant execute on function private.is_linked_trainer_of(uuid) to authenticated;
grant execute on function private.can_trainer_read_session(uuid, timestamptz) to authenticated;

-- 3. plans ------------------------------------------------------------------------
drop policy if exists plans_owner_or_trainer on public.plans;

create policy plans_select on public.plans
  for select to authenticated
  using (
    (
      (created_by is null or created_by = user_id or private.is_active_link(created_by, user_id))
      and (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id))
    )
    or (created_by = (select auth.uid()) and private.is_linked_trainer_of(user_id))
  );

create policy plans_insert on public.plans
  for insert to authenticated
  with check (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id));

create policy plans_update on public.plans
  for update to authenticated
  using (
    (user_id = (select auth.uid()) and (created_by is null or created_by = (select auth.uid())))
    or (created_by = (select auth.uid()) and private.is_active_trainer_of(user_id))
  )
  with check (
    (user_id = (select auth.uid()) and (created_by is null or created_by = (select auth.uid())))
    or (created_by = (select auth.uid()) and private.is_active_trainer_of(user_id))
  );

create policy plans_delete on public.plans
  for delete to authenticated
  using (
    (user_id = (select auth.uid()) and (created_by is null or created_by = (select auth.uid())))
    or (created_by = (select auth.uid()) and private.is_linked_trainer_of(user_id))
  );

-- 4. routines (same rules as plans) ------------------------------------------------
drop policy if exists routines_owner_or_trainer on public.routines;

create policy routines_select on public.routines
  for select to authenticated
  using (
    (
      (created_by is null or created_by = user_id or private.is_active_link(created_by, user_id))
      and (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id))
    )
    or (created_by = (select auth.uid()) and private.is_linked_trainer_of(user_id))
  );

create policy routines_insert on public.routines
  for insert to authenticated
  with check (user_id = (select auth.uid()) or private.is_active_trainer_of(user_id));

create policy routines_update on public.routines
  for update to authenticated
  using (
    (user_id = (select auth.uid()) and (created_by is null or created_by = (select auth.uid())))
    or (created_by = (select auth.uid()) and private.is_active_trainer_of(user_id))
  )
  with check (
    (user_id = (select auth.uid()) and (created_by is null or created_by = (select auth.uid())))
    or (created_by = (select auth.uid()) and private.is_active_trainer_of(user_id))
  );

create policy routines_delete on public.routines
  for delete to authenticated
  using (
    (user_id = (select auth.uid()) and (created_by is null or created_by = (select auth.uid())))
    or (created_by = (select auth.uid()) and private.is_linked_trainer_of(user_id))
  );

-- 5. routine_exercises: read follows the parent routine's read (the subquery is itself
-- filtered by routines_select); writes follow the parent routine's update rule.
-- Deleting a routine cascades through the FK, which bypasses RLS.
drop policy if exists routine_exercises_owner_or_trainer on public.routine_exercises;

create policy routine_exercises_select on public.routine_exercises
  for select to authenticated
  using (exists (select 1 from public.routines r where r.id = routine_exercises.routine_id));

create policy routine_exercises_insert on public.routine_exercises
  for insert to authenticated
  with check (exists (
    select 1 from public.routines r
     where r.id = routine_exercises.routine_id
       and (
         (r.user_id = (select auth.uid()) and (r.created_by is null or r.created_by = (select auth.uid())))
         or (r.created_by = (select auth.uid()) and private.is_active_trainer_of(r.user_id))
       )
  ));

create policy routine_exercises_update on public.routine_exercises
  for update to authenticated
  using (exists (
    select 1 from public.routines r
     where r.id = routine_exercises.routine_id
       and (
         (r.user_id = (select auth.uid()) and (r.created_by is null or r.created_by = (select auth.uid())))
         or (r.created_by = (select auth.uid()) and private.is_active_trainer_of(r.user_id))
       )
  ))
  with check (exists (
    select 1 from public.routines r
     where r.id = routine_exercises.routine_id
       and (
         (r.user_id = (select auth.uid()) and (r.created_by is null or r.created_by = (select auth.uid())))
         or (r.created_by = (select auth.uid()) and private.is_active_trainer_of(r.user_id))
       )
  ));

create policy routine_exercises_delete on public.routine_exercises
  for delete to authenticated
  using (exists (
    select 1 from public.routines r
     where r.id = routine_exercises.routine_id
       and (
         (r.user_id = (select auth.uid()) and (r.created_by is null or r.created_by = (select auth.uid())))
         or (r.created_by = (select auth.uid()) and private.is_active_trainer_of(r.user_id))
       )
  ));

-- 6. Plan filing: a routine's plan must have the same owner AND the same author.
-- Stops a client filing their routine into a coach's plan (it would vanish with the plan
-- after unlink) and a coach filing into a client's plan. Runs after enforce_attribution
-- (trigger names sort alphabetically), so new.created_by is already stamped.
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
  ) then
    raise exception 'plan must belong to the routine owner and author' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- 7. Sessions read: owner, active trainer, or archived trainer for sessions started
-- before the unlink date. Writes stay owner-only (ADR 4). Children inherit through
-- the workout_sessions subquery, which is itself RLS-filtered.
drop policy if exists workout_sessions_select on public.workout_sessions;
create policy workout_sessions_select on public.workout_sessions
  for select to authenticated
  using (user_id = (select auth.uid()) or private.can_trainer_read_session(user_id, started_at));

drop policy if exists session_exercises_select on public.session_exercises;
create policy session_exercises_select on public.session_exercises
  for select to authenticated
  using (exists (select 1 from public.workout_sessions ws where ws.id = session_exercises.session_id));

drop policy if exists session_sets_select on public.session_sets;
create policy session_sets_select on public.session_sets
  for select to authenticated
  using (exists (
    select 1 from public.session_exercises se
     where se.id = session_sets.session_exercise_id
  ));
