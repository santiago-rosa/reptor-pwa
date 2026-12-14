-- Rollback for 20261212165032_p33_2_admin_coaches (emergency use only; normally fix forward).
-- Roll back the app that calls admin_list_coaches first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261212165032';

begin;

drop function public.admin_list_coaches();

commit;
