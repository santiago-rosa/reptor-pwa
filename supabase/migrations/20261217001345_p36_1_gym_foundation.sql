-- P36.1: gym foundation (Epic 36, ADR 52). A gym is an organisation people belong to with a role
-- (owner, coach, member), never a shared account. Only the app admin creates gyms and links each
-- to its owner (decided 2026-12-17), and sees every gym. Joining (invites) comes in P36.2.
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

-- What gym owners do (rule 15). Private, like admin_actions; P36.7 shows it to the owner.
create table public.organization_actions (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  -- No foreign key: the record outlives the account
  target_id uuid,
  action text not null,
  created_at timestamp with time zone not null default now(),
  constraint organization_actions_action_check check (action in ('create_gym', 'set_owner'))
);
create index idx_organization_actions_org on public.organization_actions using btree (org_id, created_at desc);
create index idx_organization_actions_actor_id on public.organization_actions using btree (actor_id);

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_actions enable row level security;
revoke all on table public.organizations, public.organization_members, public.organization_actions
  from public, anon, authenticated;
-- Read-only through the API, under RLS; every write goes through the RPCs below
grant select on table public.organizations, public.organization_members to authenticated;

alter table public.admin_actions drop constraint admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action in ('revoke_trainer', 'restore_trainer', 'block', 'unblock', 'create_gym', 'set_gym_owner'));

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

-- Makes p_email's account the gym's owner. The previous owner stays in the gym as a coach; an
-- account already in the gym (any role, even one that left) is promoted. One owned gym per account.
create function private.set_organization_owner(p_org uuid, p_email text, p_actor uuid)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_owner uuid;
begin
  select p.id into v_owner from public.profiles p where lower(p.email) = lower(btrim(coalesce(p_email, '')));
  if v_owner is null then
    raise exception 'No account with that email' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.organization_members m
             where m.user_id = v_owner and m.role = 'owner' and m.status = 'active' and m.org_id <> p_org) then
    raise exception 'That account already owns a gym' using errcode = '23505';
  end if;
  update public.organization_members m set role = 'coach'
   where m.org_id = p_org and m.role = 'owner' and m.user_id <> v_owner;
  insert into public.organization_members as m (org_id, user_id, role)
  values (p_org, v_owner, 'owner')
  on conflict on constraint organization_members_pkey do update
    set role = 'owner', status = 'active', left_at = null,
        joined_at = case when m.status = 'left' then now() else m.joined_at end;
  insert into public.organization_actions (org_id, actor_id, target_id, action) values (p_org, p_actor, v_owner, 'set_owner');
  return v_owner;
end;
$function$;
revoke all on function private.set_organization_owner(uuid, text, uuid) from public, anon, authenticated;

-- Admin: create a gym, optionally linking its owner by email right away
create function public.admin_create_organization(p_name text, p_owner_email text default null)
 returns public.organizations
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  v_name text := btrim(coalesce(p_name, ''));
  v_org public.organizations;
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_name = '' then
    raise exception 'Gym name is required' using errcode = '22023';
  end if;
  if char_length(v_name) > 80 then
    raise exception 'Gym name is too long' using errcode = '22023';
  end if;
  insert into public.organizations (name, created_by) values (v_name, v_admin) returning * into v_org;
  insert into public.organization_actions (org_id, actor_id, action) values (v_org.id, v_admin, 'create_gym');
  insert into public.admin_actions (admin_id, target_id, action) values (v_admin, v_org.id, 'create_gym');
  if nullif(btrim(coalesce(p_owner_email, '')), '') is not null then
    perform private.set_organization_owner(v_org.id, p_owner_email, v_admin);
    insert into public.admin_actions (admin_id, target_id, action) values (v_admin, v_org.id, 'set_gym_owner');
  end if;
  return v_org;
end;
$function$;
revoke all on function public.admin_create_organization(text, text) from public, anon;
grant execute on function public.admin_create_organization(text, text) to authenticated, service_role;

-- Admin: link (or change) a gym's owner by email. Returns the owner's account id.
create function public.admin_set_organization_owner(p_org uuid, p_owner_email text)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  v_owner uuid;
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizations o where o.id = p_org) then
    raise exception 'Gym not found' using errcode = 'P0002';
  end if;
  v_owner := private.set_organization_owner(p_org, p_owner_email, v_admin);
  insert into public.admin_actions (admin_id, target_id, action) values (v_admin, p_org, 'set_gym_owner');
  return v_owner;
end;
$function$;
revoke all on function public.admin_set_organization_owner(uuid, text) from public, anon;
grant execute on function public.admin_set_organization_owner(uuid, text) to authenticated, service_role;

-- Admin: every gym with its owner and head counts, newest first
create function public.admin_list_organizations()
 returns table(
   org_id uuid,
   name text,
   created_at timestamp with time zone,
   owner_id uuid,
   owner_email text,
   owner_name text,
   coaches integer,
   members integer
 )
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
  select o.id, o.name, o.created_at, p.id, p.email, p.full_name,
    (select count(*)::int from public.organization_members m
      where m.org_id = o.id and m.status = 'active' and m.role = 'coach'),
    (select count(*)::int from public.organization_members m
      where m.org_id = o.id and m.status = 'active' and m.role = 'member')
  from public.organizations o
  left join public.organization_members om on om.org_id = o.id and om.role = 'owner' and om.status = 'active'
  left join public.profiles p on p.id = om.user_id
  order by o.created_at desc, o.id;
end;
$function$;
revoke all on function public.admin_list_organizations() from public, anon;
grant execute on function public.admin_list_organizations() to authenticated, service_role;
