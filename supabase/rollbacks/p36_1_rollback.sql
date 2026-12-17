-- Rollback for 20261217001345_p36_1_gym_foundation (emergency use only; normally fix forward).
-- Drops every gym and membership (export them first if they matter).
-- Only valid while no later Epic 36 migration depends on these tables.
-- Roll back the app that calls admin_*_organization* first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261217001345';

begin;

drop function public.admin_list_organizations();
drop function public.admin_set_organization_owner(uuid, text);
drop function public.admin_create_organization(text, text);
drop function private.set_organization_owner(uuid, text, uuid);
drop policy organization_members_select on public.organization_members;
drop policy organizations_select on public.organizations;
drop function private.is_org_staff_of_member(uuid, uuid);
drop function private.is_org_owner(uuid);
drop function private.is_org_staff(uuid);
drop function private.is_org_member(uuid);
drop table public.organization_actions;
drop table public.organization_members;
drop table public.organizations;

delete from public.admin_actions where action in ('create_gym', 'set_gym_owner');
alter table public.admin_actions drop constraint admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action in ('revoke_trainer', 'restore_trainer', 'block', 'unblock'));

commit;
