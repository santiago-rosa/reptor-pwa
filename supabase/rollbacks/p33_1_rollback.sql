-- Rollback for 20261212140947_p33_1_admin_foundation (emergency use only; normally fix forward).
-- Drops the admin RPCs, the helper and the admin list (its rows are lost: re-add them by SQL).
-- Roll back the app that calls is_app_admin / admin_get_overview first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261212140947';

begin;

drop function public.admin_get_overview();
drop function public.is_app_admin();
drop function private.is_admin();
drop table public.app_admins;

commit;
