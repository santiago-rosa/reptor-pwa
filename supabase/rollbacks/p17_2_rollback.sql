-- Rollback for P17.2 (NOT applied automatically). Removes the invite RPCs; existing links are kept.
begin;
drop function if exists public.create_trainer_invite(text);
drop function if exists public.get_trainer_invite_by_code(text);
drop function if exists public.get_my_pending_trainer_invites();
drop function if exists public.accept_trainer_invite(uuid, text);
drop function if exists public.decline_trainer_invite(uuid);
drop function if exists public.archive_trainer_link(uuid);
drop function if exists private.confirmed_email_of(uuid);
commit;
