-- One-time (TEST.4): make live's migration history match supabase/migrations, so
-- `supabase db push` from CI sees the baseline as applied and pushes only later files.
--
-- Changes ONLY the CLI's history table (supabase_migrations.schema_migrations), never the schema.
-- Equivalent to `supabase migration repair --status reverted <19 versions>` +
-- `supabase migration repair --status applied 20261204200000`, plus a backup.
--
-- Guarded: does nothing unless the history is exactly the 19 pre-baseline versions.
-- Undo: see the bottom of this file.

begin;

do $$
declare
  v_expected text[] := array[
    '20260429193042','20260429202031','20260429202036','20260518215417','20261126193045',
    '20261130174555','20261130174616','20261130182534','20261130185107','20261130185132',
    '20261201142829','20261201143008','20261201143017','20261201143049','20261201200746',
    '20261201202237','20261203163549','20261203215533','20261204175736'];
  v_actual text[];
begin
  select array_agg(version order by version) into v_actual from supabase_migrations.schema_migrations;
  if v_actual is distinct from v_expected then
    raise exception 'Unexpected migration history, aborting: %', v_actual;
  end if;
end $$;

-- Full copy of the old history (statements included), kept in the CLI's own schema
create table supabase_migrations.schema_migrations_pre_baseline as
  select * from supabase_migrations.schema_migrations;

delete from supabase_migrations.schema_migrations;

insert into supabase_migrations.schema_migrations (version, name, statements)
values ('20261204200000', 'baseline', '{}');

commit;

-- Undo (restores the old history exactly):
--   begin;
--   delete from supabase_migrations.schema_migrations;
--   insert into supabase_migrations.schema_migrations select * from supabase_migrations.schema_migrations_pre_baseline;
--   drop table supabase_migrations.schema_migrations_pre_baseline;
--   commit;
