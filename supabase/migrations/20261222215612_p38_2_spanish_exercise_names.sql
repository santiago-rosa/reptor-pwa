-- P38.2: Spanish names for the last 7 catalog exercises. They're legacy rows from the original seed
-- (kept because old workouts reference them), so they had no name_en or name_es and showed in English
-- in Spanish mode. Wording follows the catalog's own variants (e.g. "Jalón al pecho con agarre…").
-- Data only, and only fills what's empty: safe to re-run, and the app in production already reads name_es.
update public.exercises e
set name_es = v.name_es,
    name_en = coalesce(e.name_en, e.name)
from (values
  ('2151a2dd-1fdc-4077-9de8-829a91a226f7'::uuid, 'Rueda abdominal (Ab wheel)'),
  ('dcd03df6-ba4f-4a25-a051-19a9c96eb00a'::uuid, 'Curl con barra'),
  ('43bc1831-e81d-4e3f-aacb-ef21b1e7db60'::uuid, 'Press de banca'),
  ('46a0560f-ce5b-48e4-92b6-70503f5354f3'::uuid, 'Press de banca inclinado'),
  ('3f51b10e-2dba-4613-935e-8bfc16251037'::uuid, 'Jalón al pecho'),
  ('f8520d84-d424-486f-877d-a9428048517d'::uuid, 'Dominadas'),
  ('57645006-85cd-4fad-b456-28f56b4fb832'::uuid, 'Remo sentado en polea baja')
) as v(id, name_es)
where e.id = v.id
  and e.created_by is null
  and (e.name_es is null or btrim(e.name_es) = '');
