-- Rollback for 20261223140739_p39_3_admin_unlink (emergency use only; normally fix forward).
-- Drops the admin unlink RPCs. Links the admin already ended stay ended (re-link with a new invite).
-- The admin_actions rows about them are deleted so the narrower check fits again; the gyms' own
-- logs keep their 'remove' entries. Roll back the app's Unlink buttons first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261223140739';

begin;

drop function public.admin_cancel_trainer_invite(uuid);
drop function public.admin_remove_organization_member(uuid, uuid);
drop function public.admin_end_trainer_link(uuid);

delete from public.admin_actions where action in ('end_trainer_link', 'remove_from_gym', 'cancel_trainer_invite');
alter table public.admin_actions drop constraint admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action in ('revoke_trainer', 'restore_trainer', 'block', 'unblock', 'create_gym', 'set_gym_owner',
                    'create_coach_invite', 'revoke_coach_invite'));

commit;
