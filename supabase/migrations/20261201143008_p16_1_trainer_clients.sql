-- P16.1 (2/4): N:M trainer_clients link table + helper functions

create table public.trainer_clients (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade,
  invite_email text,
  invite_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trainer_clients_not_self check (trainer_id <> client_id),
  constraint trainer_clients_active_has_client check (status <> 'active' or client_id is not null)
);

create unique index trainer_clients_trainer_client_uniq
  on public.trainer_clients (trainer_id, client_id)
  where client_id is not null;
create index idx_trainer_clients_active
  on public.trainer_clients (trainer_id, client_id)
  where status = 'active';
create index idx_trainer_clients_client_id
  on public.trainer_clients (client_id);

create trigger trainer_clients_set_updated_at
  before update on public.trainer_clients
  for each row execute function private.set_updated_at();

alter table public.trainer_clients enable row level security;

-- Read-only for participants. Writes (invite/accept/decline/archive) arrive in P17.2 as RPCs.
revoke all on public.trainer_clients from anon, authenticated;
grant select on public.trainer_clients to authenticated;

create policy trainer_clients_select on public.trainer_clients
  for select to authenticated
  using (trainer_id = (select auth.uid()) or client_id = (select auth.uid()));

-- Helpers used by RLS (security definer: bypass trainer_clients RLS, no recursion)
create or replace function private.is_active_trainer_of(p_client uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and tc.status = 'active'
  );
$$;

create or replace function private.is_linked_with(p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trainer_clients tc
     where (tc.trainer_id = (select auth.uid()) and tc.client_id = p_other)
        or (tc.client_id = (select auth.uid()) and tc.trainer_id = p_other)
  );
$$;

revoke all on function private.is_active_trainer_of(uuid) from public, anon;
revoke all on function private.is_linked_with(uuid) from public, anon;
grant execute on function private.is_active_trainer_of(uuid) to authenticated;
grant execute on function private.is_linked_with(uuid) to authenticated;

-- Linked trainers/clients can see each other's profile (name for badges)
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.is_linked_with(id));
