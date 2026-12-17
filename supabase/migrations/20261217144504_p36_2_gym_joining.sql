-- P36.2: joining and leaving gyms (Epic 36). The owner creates one coach link and one member link
-- (a coach link expires after 7 days; a member link, often a printed QR code, doesn't). Joining as a
-- coach switches Trainer Mode on, unless the admin revoked this account's coach access. Coaches and
-- members leave on their own; the owner removes people; the owner can't leave (the admin changes
-- owners). Staff read the names of everyone in their gym; members read only the gym's staff.
--
-- Additive only: a new table, a new profiles policy (OR'd with profiles_select, which is unchanged),
-- new RPCs, and a wider organization_actions check. Personal coaching is pinned by
-- 23_no_org_baseline_test.
-- Rollback: supabase/rollbacks/p36_2_rollback.sql

create table public.organization_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  role text not null,
  code text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamp with time zone not null default now(),
  expires_at timestamp with time zone,
  revoked_at timestamp with time zone,
  constraint organization_invites_role_check check (role in ('coach', 'member')),
  constraint organization_invites_code_key unique (code)
);
-- One live link per role per gym: creating a new one turns the old one off
create unique index organization_invites_one_live_per_role on public.organization_invites (org_id, role) where revoked_at is null;
create index idx_organization_invites_created_by on public.organization_invites using btree (created_by);

alter table public.organization_invites enable row level security;
revoke all on table public.organization_invites from public, anon, authenticated;
grant select on table public.organization_invites to authenticated;
-- Only the owner sees the gym's links
create policy organization_invites_select on public.organization_invites as permissive for select to authenticated
  using (private.is_org_owner(org_id));

alter table public.organization_actions drop constraint organization_actions_action_check;
alter table public.organization_actions add constraint organization_actions_action_check
  check (action in ('create_gym', 'set_owner', 'create_invite', 'revoke_invite', 'join', 'leave', 'remove'));

-- Names inside a gym. Staff read everyone who is or was in their gym (ex-members' history stays
-- readable later, P36.6); a member reads only the gym's current staff, never other members.
create function private.can_see_in_org(p_other uuid)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists (
    select 1
      from public.organization_members me
      join public.organization_members them on them.org_id = me.org_id
     where me.user_id = (select auth.uid()) and me.status = 'active'
       and them.user_id = p_other
       and (
         (me.role in ('owner', 'coach'))
         or (them.status = 'active' and them.role in ('owner', 'coach'))
       )
  );
$function$;
revoke all on function private.can_see_in_org(uuid) from public, anon;
grant execute on function private.can_see_in_org(uuid) to authenticated;

create policy profiles_select_org on public.profiles as permissive for select to authenticated
  using (private.can_see_in_org(id));

-- Owner: a new link for a role (the previous one of that role stops working)
create function public.create_organization_invite(p_org uuid, p_role text)
 returns public.organization_invites
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_invite public.organization_invites;
begin
  if not private.is_org_owner(p_org) then
    raise exception 'Only the gym owner can do this' using errcode = '42501';
  end if;
  if p_role not in ('coach', 'member') then
    raise exception 'Unknown role: %', p_role using errcode = '22023';
  end if;
  update public.organization_invites i set revoked_at = now()
   where i.org_id = p_org and i.role = p_role and i.revoked_at is null;
  insert into public.organization_invites (org_id, role, created_by, expires_at)
  values (p_org, p_role, v_uid, case when p_role = 'coach' then now() + interval '7 days' end)
  returning * into v_invite;
  insert into public.organization_actions (org_id, actor_id, action) values (p_org, v_uid, 'create_invite');
  return v_invite;
end;
$function$;
revoke all on function public.create_organization_invite(uuid, text) from public, anon;
grant execute on function public.create_organization_invite(uuid, text) to authenticated, service_role;

-- Owner: turn a link off
create function public.revoke_organization_invite(p_invite uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_org uuid;
begin
  select i.org_id into v_org from public.organization_invites i where i.id = p_invite;
  if v_org is null or not private.is_org_owner(v_org) then
    raise exception 'Only the gym owner can do this' using errcode = '42501';
  end if;
  update public.organization_invites i set revoked_at = coalesce(i.revoked_at, now()) where i.id = p_invite;
  insert into public.organization_actions (org_id, actor_id, action) values (v_org, (select auth.uid()), 'revoke_invite');
end;
$function$;
revoke all on function public.revoke_organization_invite(uuid) from public, anon;
grant execute on function public.revoke_organization_invite(uuid) to authenticated, service_role;

-- What a link offers, for the join page. No row for an unknown code. `usable` is false once the
-- link is turned off or expired; `my_role` is the caller's current role in that gym, if any.
create function public.get_organization_invite(p_code text)
 returns table(org_id uuid, org_name text, role text, usable boolean, my_role text, coach_access_revoked boolean)
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  return query
  select o.id, o.name, i.role,
         i.revoked_at is null and (i.expires_at is null or i.expires_at > now()),
         (select m.role from public.organization_members m where m.org_id = o.id and m.user_id = v_uid and m.status = 'active'),
         exists (select 1 from public.coach_access_requests r where r.user_id = v_uid and r.status = 'revoked')
           and not coalesce((select p.is_trainer from public.profiles p where p.id = v_uid), false)
    from public.organization_invites i
    join public.organizations o on o.id = i.org_id
   where i.code = upper(btrim(coalesce(p_code, '')));
end;
$function$;
revoke all on function public.get_organization_invite(text) from public, anon;
grant execute on function public.get_organization_invite(text) to authenticated, service_role;

-- Join with a link. Returns the role joined as. Joining as a coach switches Trainer Mode on.
create function public.join_organization(p_code text)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_invite public.organization_invites;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_invite from public.organization_invites i where i.code = upper(btrim(coalesce(p_code, '')));
  if not found or v_invite.revoked_at is not null or (v_invite.expires_at is not null and v_invite.expires_at <= now()) then
    raise exception 'This gym link is no longer valid' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.organization_members m
             where m.org_id = v_invite.org_id and m.user_id = v_uid and m.status = 'active') then
    raise exception 'You are already in this gym' using errcode = '23505';
  end if;
  if v_invite.role = 'coach' then
    if exists (select 1 from public.coach_access_requests r where r.user_id = v_uid and r.status = 'revoked')
       and not coalesce((select p.is_trainer from public.profiles p where p.id = v_uid), false) then
      raise exception 'Coach access was turned off for this account' using errcode = '42501';
    end if;
    update public.profiles p set is_trainer = true where p.id = v_uid and not p.is_trainer;
    insert into public.coach_access_requests as r (user_id, status, decided_at)
    values (v_uid, 'approved', now())
    on conflict on constraint coach_access_requests_pkey do update
      set status = 'approved', decided_at = now(), decided_by = null
      where r.status <> 'approved';
  end if;
  insert into public.organization_members as m (org_id, user_id, role)
  values (v_invite.org_id, v_uid, v_invite.role)
  on conflict on constraint organization_members_pkey do update
    set role = excluded.role, status = 'active', joined_at = now(), left_at = null;
  insert into public.organization_actions (org_id, actor_id, target_id, action) values (v_invite.org_id, v_uid, v_uid, 'join');
  return v_invite.role;
end;
$function$;
revoke all on function public.join_organization(text) from public, anon;
grant execute on function public.join_organization(text) to authenticated, service_role;

-- Leave a gym. The owner can't: the admin hands the gym to someone else first.
create function public.leave_organization(p_org uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
begin
  select m.role into v_role from public.organization_members m
   where m.org_id = p_org and m.user_id = v_uid and m.status = 'active';
  if v_role is null then
    raise exception 'You are not in this gym' using errcode = 'P0002';
  end if;
  if v_role = 'owner' then
    raise exception 'The owner cannot leave the gym' using errcode = '22023';
  end if;
  update public.organization_members m set status = 'left', left_at = now()
   where m.org_id = p_org and m.user_id = v_uid;
  insert into public.organization_actions (org_id, actor_id, target_id, action) values (p_org, v_uid, v_uid, 'leave');
end;
$function$;
revoke all on function public.leave_organization(uuid) from public, anon;
grant execute on function public.leave_organization(uuid) to authenticated, service_role;

-- Owner: remove a coach or a member
create function public.remove_organization_member(p_org uuid, p_user uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
begin
  if not private.is_org_owner(p_org) then
    raise exception 'Only the gym owner can do this' using errcode = '42501';
  end if;
  update public.organization_members m set status = 'left', left_at = now()
   where m.org_id = p_org and m.user_id = p_user and m.status = 'active' and m.role <> 'owner';
  if not found then
    raise exception 'Not someone the owner can remove' using errcode = 'P0002';
  end if;
  insert into public.organization_actions (org_id, actor_id, target_id, action) values (p_org, v_uid, p_user, 'remove');
end;
$function$;
revoke all on function public.remove_organization_member(uuid, uuid) from public, anon;
grant execute on function public.remove_organization_member(uuid, uuid) to authenticated, service_role;
