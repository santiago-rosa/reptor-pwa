-- P36.7a: the gym dashboard (Epic 36, rule 15). The staff see how members are training (last
-- workout, workouts in the last 7 and 30 days); the owner renames the gym and reads the gym's
-- action log. Every owner action stays recorded in organization_actions.
--
-- Additive only:
--   * organization_actions gains a nullable `detail` (a link's role, a gym's new name) and the
--     'rename' action; older rows keep detail = null;
--   * create_organization_invite / revoke_organization_invite: same checks and effects, they now
--     also record the link's role in `detail`;
--   * three new RPCs. No table policy changes; personal coaching is pinned by 23_no_org_baseline_test.
-- Rollback: supabase/rollbacks/p36_7a_rollback.sql

alter table public.organization_actions add column detail text;
alter table public.organization_actions drop constraint organization_actions_action_check;
alter table public.organization_actions add constraint organization_actions_action_check
  check (action in ('create_gym', 'set_owner', 'create_invite', 'revoke_invite', 'join', 'leave', 'remove', 'rename'));

-- As in P36.2, plus the link's role in the log
create or replace function public.create_organization_invite(p_org uuid, p_role text)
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
  insert into public.organization_actions (org_id, actor_id, action, detail) values (p_org, v_uid, 'create_invite', p_role);
  return v_invite;
end;
$function$;

-- As in P36.2, plus the link's role in the log
create or replace function public.revoke_organization_invite(p_invite uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_org uuid;
  v_role text;
begin
  select i.org_id, i.role into v_org, v_role from public.organization_invites i where i.id = p_invite;
  if v_org is null or not private.is_org_owner(v_org) then
    raise exception 'Only the gym owner can do this' using errcode = '42501';
  end if;
  update public.organization_invites i set revoked_at = coalesce(i.revoked_at, now()) where i.id = p_invite;
  insert into public.organization_actions (org_id, actor_id, action, detail) values (v_org, (select auth.uid()), 'revoke_invite', v_role);
end;
$function$;

-- Owner: rename the gym (same rules as the admin's create: trimmed, 1-80 characters)
create function public.rename_organization(p_org uuid, p_name text)
 returns public.organizations
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_org public.organizations;
begin
  if not private.is_org_owner(p_org) then
    raise exception 'Only the gym owner can do this' using errcode = '42501';
  end if;
  if v_name = '' then
    raise exception 'Gym name is required' using errcode = '22023';
  end if;
  if char_length(v_name) > 80 then
    raise exception 'Gym name is too long' using errcode = '22023';
  end if;
  update public.organizations o set name = v_name where o.id = p_org returning * into v_org;
  insert into public.organization_actions (org_id, actor_id, action, detail)
  values (p_org, (select auth.uid()), 'rename', v_name);
  return v_org;
end;
$function$;
revoke all on function public.rename_organization(uuid, text) from public, anon;
grant execute on function public.rename_organization(uuid, text) to authenticated, service_role;

-- Staff: each current member's training, for the dashboard. Finished workouts only, by start
-- time. The staff can already read these workouts (P36.6); this returns only the counts.
create function public.get_organization_member_activity(p_org uuid)
 returns table(
   user_id uuid,
   joined_at timestamp with time zone,
   last_workout_at timestamp with time zone,
   workouts_7d integer,
   workouts_30d integer
 )
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_org_staff(p_org) then
    raise exception 'Only the gym staff can do this' using errcode = '42501';
  end if;
  return query
  select m.user_id, m.joined_at,
    (select max(s.started_at) from public.workout_sessions s
      where s.user_id = m.user_id and s.finished_at is not null),
    (select count(*)::int from public.workout_sessions s
      where s.user_id = m.user_id and s.finished_at is not null and s.started_at >= now() - interval '7 days'),
    (select count(*)::int from public.workout_sessions s
      where s.user_id = m.user_id and s.finished_at is not null and s.started_at >= now() - interval '30 days')
  from public.organization_members m
  where m.org_id = p_org and m.status = 'active' and m.role = 'member'
  order by m.joined_at, m.user_id;
end;
$function$;
revoke all on function public.get_organization_member_activity(uuid) from public, anon;
grant execute on function public.get_organization_member_activity(uuid) to authenticated, service_role;

-- Owner: the gym's action log, newest first. Names only for people who are or were in the gym;
-- anyone else (the app admin creating the gym or linking its owner) comes back without a name.
create function public.list_organization_actions(p_org uuid, p_limit integer default 100)
 returns table(
   id bigint,
   action text,
   detail text,
   created_at timestamp with time zone,
   actor_id uuid,
   actor_name text,
   target_id uuid,
   target_name text
 )
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_org_owner(p_org) then
    raise exception 'Only the gym owner can do this' using errcode = '42501';
  end if;
  return query
  select a.id, a.action, a.detail, a.created_at,
    a.actor_id, (select coalesce(nullif(btrim(p.full_name), ''), p.email) from public.profiles p
      join public.organization_members m on m.user_id = p.id and m.org_id = a.org_id where p.id = a.actor_id),
    a.target_id, (select coalesce(nullif(btrim(p.full_name), ''), p.email) from public.profiles p
      join public.organization_members m on m.user_id = p.id and m.org_id = a.org_id where p.id = a.target_id)
  from public.organization_actions a
  where a.org_id = p_org
  order by a.created_at desc, a.id desc
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$function$;
revoke all on function public.list_organization_actions(uuid, integer) from public, anon;
grant execute on function public.list_organization_actions(uuid, integer) to authenticated, service_role;
