-- P18.1: a routine may only sit in a plan owned by the same user.
-- RLS can't express this: the plan_id FK check bypasses RLS, so a trainer of
-- several clients (or anyone who knows a plan UUID) could file a routine into
-- another user's plan. SECURITY DEFINER so the check sees the plan regardless of RLS.
create or replace function private.enforce_routine_plan_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.plan_id is not null and not exists (
    select 1 from public.plans p where p.id = new.plan_id and p.user_id = new.user_id
  ) then
    raise exception 'plan must belong to the routine owner' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_routine_plan_owner() from public, anon, authenticated;

create trigger routines_enforce_plan_owner
  before insert or update of plan_id, user_id on public.routines
  for each row execute function private.enforce_routine_plan_owner();
