-- P23.1: user-created exercises next to the read-only catalog (replaces ADR 8, see ADR 29).
--
-- Expand-only: three new columns (created_by null = catalog row), new policies, two triggers.
-- The app in production reads exercises with `select *` and embeds `exercises(name)` in routines
-- and sessions, so it keeps working: until P23.2 nobody can create a custom exercise, and every
-- catalog row stays readable by every signed-in user.
--
-- Visibility (agreed 2026-12-05): a custom exercise is readable by its owner, the owner's active
-- coaches and active clients, and by anyone who can read a routine or a workout that uses it.
-- That last rule is what keeps history (and an ex-coach's ADR 15 view of it) showing the name
-- after an unlink. Catalog rows are readable by everyone and writable by no one.
--
-- No hard deletes: the owner archives (archived_at) instead. A delete would break history, and
-- an offline workout logged with the exercise could reach the server days later and fail on the
-- foreign key. Archived exercises keep working everywhere; the picker hides them (P23.2).
--
-- A routine or workout may only reference a catalog exercise, your own, or one made by someone
-- you are or were linked with. Without that guard, knowing an id would be enough to read a
-- private exercise (insert it into your own routine, then read it through "used by"). Past links
-- count, so an offline workout or a routine edit arriving after an unlink still saves.
-- Rollback: supabase/rollbacks/p23_1_rollback.sql

alter table public.exercises
  add column created_by uuid,
  add column created_at timestamp with time zone default now() not null,
  add column archived_at timestamp with time zone;

alter table public.exercises
  add constraint exercises_created_by_fkey foreign key (created_by) references public.profiles(id) on delete cascade;
-- Catalog rows are left as they are; a custom row needs a trimmed, bounded name and sane fields
alter table public.exercises
  add constraint exercises_custom_fields_check check (
    created_by is null or (
      name = btrim(name) and char_length(name) between 1 and 100
      and char_length(equipment) between 1 and 50
      and char_length(category) between 1 and 50
      and jsonb_typeof(muscle_groups) = 'array'
    )
  );

create index idx_exercises_created_by on public.exercises using btree (created_by);
-- One live exercise per name and owner, so an exact-name match (AI import) is never ambiguous
create unique index exercises_custom_name_key on public.exercises (created_by, lower(name))
  where created_by is not null and archived_at is null;

-- created_by is always the caller (never sent by the app), and owner, id and created_at never change
create function private.enforce_exercise_owner()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  if (select auth.uid()) is null then
    return new; -- migrations, seed, service role: the catalog is maintained here
  end if;
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
    new.created_at := now();
  else
    if new.id is distinct from old.id then
      raise exception 'id cannot be changed' using errcode = '42501';
    end if;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$function$;

create trigger exercises_enforce_owner before insert or update on public.exercises
  for each row execute function private.enforce_exercise_owner();

-- Routine and workout rows may only point at exercises the caller may use (see above).
-- SECURITY DEFINER to read the exercise's owner even when the caller can't see the row yet.
create function private.guard_exercise_reference()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_owner uuid;
begin
  if v_uid is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.exercise_id is not distinct from old.exercise_id then
    return new; -- offline re-syncs rewrite the same row
  end if;
  select e.created_by into v_owner from public.exercises e where e.id = new.exercise_id;
  if not found then
    return new; -- the foreign key reports it
  end if;
  if v_owner is null or v_owner = v_uid or private.is_linked_with(v_owner) then
    return new;
  end if;
  -- Same answer as for a missing exercise: nothing to learn by probing ids
  raise exception 'Exercise not found' using errcode = '42501';
end;
$function$;

create trigger routine_exercises_guard_exercise before insert or update of exercise_id on public.routine_exercises
  for each row execute function private.guard_exercise_reference();
create trigger session_exercises_guard_exercise before insert or update of exercise_id on public.session_exercises
  for each row execute function private.guard_exercise_reference();

-- Policies: one per command. The "used by" checks run with the caller's own RLS on
-- routine_exercises / session_exercises, so they only see rows the caller may read.
drop policy "Exercises are readable by any authenticated user" on public.exercises;

create policy exercises_select on public.exercises as permissive for select to authenticated
  using (
    created_by is null
    or created_by = (select auth.uid())
    or private.is_active_link(created_by, (select auth.uid()))
    or private.is_active_trainer_of(created_by)
    or exists (select 1 from public.routine_exercises re where re.exercise_id = exercises.id)
    or exists (select 1 from public.session_exercises se where se.exercise_id = exercises.id)
  );
create policy exercises_insert on public.exercises as permissive for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy exercises_update on public.exercises as permissive for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));
-- No delete policy: archive instead. The privilege goes too, so a delete fails loudly.

revoke delete, truncate on public.exercises from anon, authenticated;
revoke insert, update on public.exercises from anon;

revoke all on function private.enforce_exercise_owner() from public, anon, authenticated, service_role;
revoke all on function private.guard_exercise_reference() from public, anon, authenticated, service_role;
