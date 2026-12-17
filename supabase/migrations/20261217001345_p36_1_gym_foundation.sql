-- P36.1: gym foundation (Epic 36, ADR 52). A gym is an organisation people belong to with a role
-- (owner, coach, member), never a shared account. The app admin decides who may create a gym;
-- that account creates one and becomes its owner. Joining (invites) comes in P36.2.
--
-- Additive only: new tables, helpers and RPCs. No existing table, policy or helper changes, except
-- widening admin_actions' allowed actions. Personal coaching is pinned by 23_no_org_baseline_test.
-- Rollback: supabase/rollbacks/p36_1_rollback.sql

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_path text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint organizations_name_length check (char_length(btrim(name)) between 1 and 80)
);
create index idx_organizations_created_by on public.organizations using btree (created_by);
create trigger organizations_set_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();

-- One row per person per gym: an owner who also coaches is just 'owner'. Leaving keeps the row
-- ('left' + left_at) so the P18.4-style "read-only before the leave date" rule has a date (P36.2+).
create table public.organization_members (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null,
  status text not null default 'active',
  joined_at timestamp with time zone not null default now(),
  left_at timestamp with time zone,
  primary key (org_id, user_id),
  constraint organization_members_role_check check (role in ('owner', 'coach', 'member')),
  constraint organization_members_status_check check (status in ('active', 'left')),
  constraint organization_members_left_at_check check ((status = 'left') = (left_at is not null))
);
create index idx_organization_members_user_id on public.organization_members using btree (user_id);

-- Who the app admin allowed to create a gym. Private, like coach_access_requests.
create table public.gym_creators (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamp with time zone not null default now()
);
create index idx_gym_creators_granted_by on public.gym_creators using btree (granted_by);

-- What gym owners do (rule 15). Private, like admin_actions; P36.7 shows it to the owner.
create table public.organization_actions (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  -- No foreign key: the record outlives the account
  target_id uuid,
  action text not null,
  created_at timestamp with time zone not null default now(),
  constraint organization_actions_action_check check (action in ('create_gym'))
);
create index idx_organization_actions_org on public.organization_actions using btree (org_id, created_at desc);
create index idx_organization_actions_actor_id on public.organization_actions using btree (actor_id);

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.gym_creators enable row level security;
alter table public.organization_actions enable row level security;
revoke all on table public.organizations, public.organization_members, public.gym_creators, public.organization_actions
  from public, anon, authenticated;
-- Read-only through the API, under RLS; every write goes through the RPCs below
grant select on table public.organizations, public.organization_members to authenticated;

alter table public.admin_actions drop constraint admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action in ('revoke_trainer', 'restore_trainer', 'block', 'unblock', 'grant_gym', 'revoke_gym'));

-- Helpers (Epic 36). SECURITY DEFINER so policies can use them without reading the table under RLS.
create function private.is_org_member(p_org uuid)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists (select 1 from public.organization_members m
    where m.org_id = p_org and m.user_id = (select auth.uid()) and m.status = 'active');
$function$;

-- Owner or coach: the gym's staff
create function private.is_org_staff(p_org uuid)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists (select 1 from public.organization_members m
    where m.org_id = p_org and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner', 'coach'));
$function$;

create function private.is_org_owner(p_org uuid)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists (select 1 from public.organization_members m
    where m.org_id = p_org and m.user_id = (select auth.uid()) and m.status = 'active' and m.role = 'owner');
$function$;

-- The caller is staff of p_org and p_member is an active member there
create function private.is_org_staff_of_member(p_member uuid, p_org uuid)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select private.is_org_staff(p_org) and exists (select 1 from public.organization_members m
    where m.org_id = p_org and m.user_id = p_member and m.status = 'active' and m.role = 'member');
$function$;

revoke all on function private.is_org_member(uuid), private.is_org_staff(uuid), private.is_org_owner(uuid),
  private.is_org_staff_of_member(uuid, uuid) from public, anon;
grant execute on function private.is_org_member(uuid), private.is_org_staff(uuid), private.is_org_owner(uuid),
  private.is_org_staff_of_member(uuid, uuid) to authenticated;

-- A member reads their gym; staff read everyone in it; anyone reads their own memberships
create policy organizations_select on public.organizations as permissive for select to authenticated
  using (private.is_org_member(id));
create policy organization_members_select on public.organization_members as permissive for select to authenticated
  using ((user_id = (select auth.uid())) or private.is_org_staff(org_id));

-- May the caller create a gym? Allowed by the admin and not already the owner of one.
create function public.can_create_organization()
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists (select 1 from public.gym_creators g where g.user_id = (select auth.uid()))
     and not exists (select 1 from public.organization_members m
       where m.user_id = (select auth.uid()) and m.role = 'owner' and m.status = 'active');
$function$;
revoke all on function public.can_create_organization() from public, anon;
grant execute on function public.can_create_organization() to authenticated, service_role;

-- Creates the gym with the caller as its owner. One owned gym per account for now.
create function public.create_organization(p_name text)
 returns public.organizations
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_name text := btrim(coalesce(p_name, ''));
  v_org public.organizations;
begin
  if v_uid is null or not exists (select 1 from public.gym_creators g where g.user_id = v_uid) then
    raise exception 'Not allowed to create a gym' using errcode = '42501';
  end if;
  if exists (select 1 from public.organization_members m where m.user_id = v_uid and m.role = 'owner' and m.status = 'active') then
    raise exception 'You already own a gym' using errcode = '23505';
  end if;
  if v_name = '' then
    raise exception 'Gym name is required' using errcode = '22023';
  end if;
  if char_length(v_name) > 80 then
    raise exception 'Gym name is too long' using errcode = '22023';
  end if;
  insert into public.organizations (name, created_by) values (v_name, v_uid) returning * into v_org;
  insert into public.organization_members (org_id, user_id, role) values (v_org.id, v_uid, 'owner');
  insert into public.organization_actions (org_id, actor_id, target_id, action) values (v_org.id, v_uid, v_uid, 'create_gym');
  return v_org;
end;
$function$;
revoke all on function public.create_organization(text) from public, anon;
grant execute on function public.create_organization(text) to authenticated, service_role;

-- Admin: allow or stop an account from creating a gym. Stopping doesn't touch a gym it already owns.
create function public.admin_set_gym_creator(p_user_id uuid, p_allowed boolean)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  if p_allowed then
    insert into public.gym_creators (user_id, granted_by) values (p_user_id, v_admin)
    on conflict on constraint gym_creators_pkey do nothing;
  else
    delete from public.gym_creators g where g.user_id = p_user_id;
  end if;
  insert into public.admin_actions (admin_id, target_id, action)
  values (v_admin, p_user_id, case when p_allowed then 'grant_gym' else 'revoke_gym' end);
  return p_allowed;
end;
$function$;
revoke all on function public.admin_set_gym_creator(uuid, boolean) from public, anon;
grant execute on function public.admin_set_gym_creator(uuid, boolean) to authenticated, service_role;

-- Admin: an account's gym status, for the coach page
create function public.admin_get_gym_status(p_user_id uuid)
 returns table(can_create boolean, owned_org_id uuid, owned_org_name text)
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select exists (select 1 from public.gym_creators g where g.user_id = p_user_id),
         o.id, o.name
  from (select 1) one
  left join public.organization_members m on m.user_id = p_user_id and m.role = 'owner' and m.status = 'active'
  left join public.organizations o on o.id = m.org_id
  limit 1;
end;
$function$;
revoke all on function public.admin_get_gym_status(uuid) from public, anon;
grant execute on function public.admin_get_gym_status(uuid) to authenticated, service_role;
