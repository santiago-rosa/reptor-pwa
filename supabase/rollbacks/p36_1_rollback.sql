-- Rollback for 20261217001345_p36_1_gym_foundation (emergency use only; normally fix forward).
-- Drops every gym, membership and gym permission (export them first if they matter).
-- Only valid while no later Epic 36 migration depends on these tables.
-- Roll back the app that calls can_create_organization / create_organization / admin_*_gym_* first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261217001345';

begin;

drop function public.admin_get_gym_status(uuid);
drop function public.admin_set_gym_creator(uuid, boolean);
drop function public.create_organization(text);
drop function public.can_create_organization();
drop policy organization_members_select on public.organization_members;
drop policy organizations_select on public.organizations;
drop function private.is_org_staff_of_member(uuid, uuid);
drop function private.is_org_owner(uuid);
drop function private.is_org_staff(uuid);
drop function private.is_org_member(uuid);
drop table public.organization_actions;
drop table public.gym_creators;
drop table public.organization_members;
drop table public.organizations;

delete from public.admin_actions where action in ('grant_gym', 'revoke_gym');
alter table public.admin_actions drop constraint admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action in ('revoke_trainer', 'restore_trainer', 'block', 'unblock'));

commit;
