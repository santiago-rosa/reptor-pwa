-- Rollback for 20261222215612_p38_2_spanish_exercise_names (emergency use only; normally fix forward).
-- Puts the 7 legacy catalog rows back to no name_en / name_es; they then show in English in Spanish mode.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261222215612';

begin;

update public.exercises
set name_es = null, name_en = null
where created_by is null
  and id in (
    '2151a2dd-1fdc-4077-9de8-829a91a226f7', 'dcd03df6-ba4f-4a25-a051-19a9c96eb00a',
    '43bc1831-e81d-4e3f-aacb-ef21b1e7db60', '46a0560f-ce5b-48e4-92b6-70503f5354f3',
    '3f51b10e-2dba-4613-935e-8bfc16251037', 'f8520d84-d424-486f-877d-a9428048517d',
    '57645006-85cd-4fad-b456-28f56b4fb832'
  );

commit;
