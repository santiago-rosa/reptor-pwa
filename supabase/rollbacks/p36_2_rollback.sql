-- Rollback for 20261217144504_p36_2_gym_joining (emergency use only; normally fix forward).
-- Drops every gym invite link. Memberships made by joining stay; Trainer Mode switched on by a
-- coach link stays on. Only valid while no later Epic 36 migration depends on this one.
-- Roll back the app that calls the join / invite / leave / remove RPCs first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261217144504';

begin;

drop function public.remove_organization_member(uuid, uuid);
drop function public.leave_organization(uuid);
drop function public.join_organization(text);
drop function public.get_organization_invite(text);
drop function public.revoke_organization_invite(uuid);
drop function public.create_organization_invite(uuid, text);
drop policy profiles_select_org on public.profiles;
drop function private.can_see_in_org(uuid);
drop table public.organization_invites;

delete from public.organization_actions where action in ('create_invite', 'revoke_invite', 'join', 'leave', 'remove');
alter table public.organization_actions drop constraint organization_actions_action_check;
alter table public.organization_actions add constraint organization_actions_action_check
  check (action in ('create_gym', 'set_owner'));

commit;
