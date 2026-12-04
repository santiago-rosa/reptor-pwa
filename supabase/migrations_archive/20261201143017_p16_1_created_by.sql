-- P16.1 (3/4): created_by attribution on plans & routines

alter table public.plans
  add column created_by uuid references public.profiles(id) on delete set null default auth.uid();
alter table public.routines
  add column created_by uuid references public.profiles(id) on delete set null default auth.uid();

update public.plans set created_by = user_id where created_by is null;
update public.routines set created_by = user_id where created_by is null;

create index idx_plans_user_id on public.plans (user_id);
create index idx_plans_created_by on public.plans (created_by);
create index idx_routines_user_id on public.routines (user_id);
create index idx_routines_created_by on public.routines (created_by);
create index idx_workout_sessions_user_id on public.workout_sessions (user_id);

-- created_by is set by the server (no badge spoofing) and immutable; user_id is immutable.
create or replace function private.enforce_attribution()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is not null then
      new.created_by := (select auth.uid());
    end if;
  elsif tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    if new.user_id is distinct from old.user_id then
      raise exception 'user_id cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_attribution() from public, anon, authenticated;

create trigger plans_enforce_attribution
  before insert or update on public.plans
  for each row execute function private.enforce_attribution();
create trigger routines_enforce_attribution
  before insert or update on public.routines
  for each row execute function private.enforce_attribution();
