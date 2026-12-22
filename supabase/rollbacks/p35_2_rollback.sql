-- Rollback for 20261222224916_p35_2_coach_invite_links (emergency use only; normally fix forward).
-- Drops coach invite links. Coaches who joined through one keep Trainer Mode. The admin_actions rows
-- about invites are deleted, so the narrower check fits again. Roll back the app's admin panel and
-- /coach/join page first. Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261222224916';

begin;

drop function public.accept_coach_invite(text);
drop function public.get_coach_invite(text);
drop function public.admin_revoke_coach_invite(uuid);
drop function public.admin_list_coach_invites();
drop function public.admin_create_coach_invite(text);
drop function private.coach_access_revoked(uuid);
drop function private.coach_invite_status(public.coach_invites);

delete from public.admin_actions where action in ('create_coach_invite', 'revoke_coach_invite');
alter table public.admin_actions drop constraint admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action in ('revoke_trainer', 'restore_trainer', 'block', 'unblock', 'create_gym', 'set_gym_owner'));

drop table public.coach_invites;

commit;
