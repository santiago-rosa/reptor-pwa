-- Rollback for 20261218162556_p36_7a_gym_dashboard (emergency use only; normally fix forward).
-- Drops the dashboard RPCs and the log's detail column; rename entries in the log are deleted
-- (the gym keeps its current name). Roll back the app's gym Overview and Settings pages first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261218162556';

begin;

drop function public.list_organization_actions(uuid, integer);
drop function public.get_organization_member_activity(uuid);
drop function public.rename_organization(uuid, text);

-- The invite RPCs as in P36.2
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
  insert into public.organization_actions (org_id, actor_id, action) values (p_org, v_uid, 'create_invite');
  return v_invite;
end;
$function$;

create or replace function public.revoke_organization_invite(p_invite uuid)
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

delete from public.organization_actions where action = 'rename';
alter table public.organization_actions drop constraint organization_actions_action_check;
alter table public.organization_actions add constraint organization_actions_action_check
  check (action in ('create_gym', 'set_owner', 'create_invite', 'revoke_invite', 'join', 'leave', 'remove'));
alter table public.organization_actions drop column detail;

commit;
