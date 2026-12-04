-- Schema drift check (TEST.1). Run on local and on live; every row's hash must match.
--   local: docker exec -i supabase_db_reptor-pwa psql -U postgres -At -F ' ' < scripts/schema-fingerprint.sql
--   live:  paste into MCP execute_sql (or the dashboard SQL editor)
select k, count(*) n, md5(string_agg(v, E'\n' order by v)) h from (
  select 'columns' k, format('%s.%s.%s %s %s %s', table_schema, table_name, column_name, data_type, is_nullable, coalesce(column_default,'')) v
    from information_schema.columns where table_schema in ('public','private')
  union all select 'constraints', conrelid::regclass::text||' '||conname||' '||pg_get_constraintdef(oid)
    from pg_constraint where connamespace in ('public'::regnamespace, 'private'::regnamespace)
  union all select 'indexes', indexdef from pg_indexes where schemaname in ('public','private')
  union all select 'functions', regexp_replace(pg_get_functiondef(p.oid), '\s+', ' ', 'g')
    from pg_proc p where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
  union all select 'function_acl', p.oid::regprocedure::text||' '||coalesce(p.proacl::text,'')
    from pg_proc p where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
  union all select 'triggers', pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid=t.tgrelid
    where not t.tgisinternal and (c.relnamespace='public'::regnamespace or t.tgrelid='auth.users'::regclass)
  union all select 'policies', format('%s %s %s %s %s %s %s', tablename, policyname, permissive, cmd, roles, coalesce(qual,''), coalesce(with_check,''))
    from pg_policies where schemaname='public'
  union all select 'rls', relname||' '||relrowsecurity||' '||relforcerowsecurity from pg_class
    where relnamespace='public'::regnamespace and relkind='r'
  union all select 'table_acl', relname||' '||coalesce(relacl::text,'') from pg_class
    where relnamespace='public'::regnamespace and relkind='r'
  union all select 'column_acl', table_name||'.'||column_name||' '||grantee||' '||privilege_type
    from information_schema.column_privileges where table_schema='public' and table_name='profiles' and grantee='authenticated'
  union all select 'schema_acl', nspname||' '||coalesce(nspacl::text,'') from pg_namespace where nspname='private'
  union all select 'exercises_rows', concat_ws('|', id, name, name_en, name_es, muscle_groups::text, equipment, category) from public.exercises
) s group by k order by k;
