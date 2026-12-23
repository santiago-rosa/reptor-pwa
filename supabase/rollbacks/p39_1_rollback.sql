-- Rollback for 20261223134617_p39_1_admin_link_tree (emergency use only; normally fix forward).
-- Drops the admin org chart's data RPC. Roll back the app's org chart page first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261223134617';

begin;

drop function public.admin_list_link_tree();

commit;
