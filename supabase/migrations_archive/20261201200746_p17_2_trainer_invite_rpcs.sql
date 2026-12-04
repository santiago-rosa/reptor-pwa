-- P17.2: invite / accept / decline / archive RPCs for trainer_clients.
-- trainer_clients has no write policies (P16.1); all writes go through these
-- SECURITY DEFINER functions, each enforcing who may do what.
-- Note: the Supabase advisor flags these as "authenticated can execute SECURITY
-- DEFINER function" (lint 0029). That is intentional — they are the app's API.

-- Caller's email, only if confirmed (prevents claiming invites with an unverified address)
create or replace function private.confirmed_email_of(p_uid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(u.email) from auth.users u
   where u.id = p_uid and u.email_confirmed_at is not null;
$$;
revoke all on function private.confirmed_email_of(uuid) from public, anon, authenticated;

-- 1. Trainer creates an invite (email-targeted or shareable link)
create or replace function public.create_trainer_invite(p_email text default null)
returns public.trainer_clients
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := nullif(lower(trim(p_email)), '');
  v_row public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and is_trainer) then
    raise exception 'Trainer Mode is not enabled' using errcode = '42501';
  end if;

  if v_email is not null then
    if length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'Invalid email address' using errcode = '22023';
    end if;
    if v_email = (select lower(email) from public.profiles where id = v_uid) then
      raise exception 'You cannot invite yourself' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.trainer_clients tc
        join public.profiles p on p.id = tc.client_id
       where tc.trainer_id = v_uid and tc.status = 'active' and lower(p.email) = v_email
    ) then
      raise exception 'This athlete is already your client' using errcode = '23505';
    end if;
    -- Idempotent: reuse an existing pending invite for the same email
    select * into v_row from public.trainer_clients
     where trainer_id = v_uid and status = 'pending' and client_id is null and invite_email = v_email
     limit 1;
    if found then
      return v_row;
    end if;
  end if;

  if (select count(*) from public.trainer_clients where trainer_id = v_uid and status = 'pending') >= 100 then
    raise exception 'Too many pending invites' using errcode = '54000';
  end if;

  insert into public.trainer_clients (trainer_id, invite_email)
  values (v_uid, v_email)
  returning * into v_row;
  return v_row;
end;
$$;

-- 2. Look up an invite by code (for the /join/:code page). Reveals only what the invitee needs.
create or replace function public.get_trainer_invite_by_code(p_code text)
returns table (
  id uuid,
  trainer_id uuid,
  trainer_name text,
  trainer_email text,
  status text,
  requires_email boolean,
  email_matches boolean,
  is_own_invite boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  return query
    select tc.id, tc.trainer_id, p.full_name, p.email, tc.status,
           tc.invite_email is not null,
           tc.invite_email is not null and tc.invite_email = v_my_email,
           tc.trainer_id = v_uid
      from public.trainer_clients tc
      join public.profiles p on p.id = tc.trainer_id
     where tc.invite_code = upper(trim(p_code))
       and ((tc.status = 'pending' and tc.client_id is null) or tc.client_id = v_uid)
     limit 1;
end;
$$;

-- 3. Pending invites addressed to the caller's (confirmed) email
create or replace function public.get_my_pending_trainer_invites()
returns table (
  id uuid,
  trainer_id uuid,
  trainer_name text,
  trainer_email text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if v_my_email is null then
    return;
  end if;
  return query
    select tc.id, tc.trainer_id, p.full_name, p.email, tc.created_at
      from public.trainer_clients tc
      join public.profiles p on p.id = tc.trainer_id
     where tc.status = 'pending'
       and tc.client_id is null
       and tc.invite_email = v_my_email
       and tc.trainer_id <> v_uid
     order by tc.created_at desc;
end;
$$;

-- 4. Accept an invite, by id (email-targeted invites) or by code (links)
create or replace function public.accept_trainer_invite(p_invite_id uuid default null, p_code text default null)
returns public.trainer_clients
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
  v_invite public.trainer_clients;
  v_existing public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if (p_invite_id is null) = (p_code is null) then
    raise exception 'Provide either an invite id or a code' using errcode = '22023';
  end if;

  if p_code is not null then
    select * into v_invite from public.trainer_clients
     where invite_code = upper(trim(p_code)) for update;
  else
    select * into v_invite from public.trainer_clients
     where id = p_invite_id for update;
  end if;

  if not found or v_invite.status <> 'pending' or v_invite.client_id is not null then
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;
  if v_invite.trainer_id = v_uid then
    raise exception 'You cannot accept your own invite' using errcode = '22023';
  end if;
  if v_invite.invite_email is not null then
    if v_my_email is null or v_invite.invite_email <> v_my_email then
      raise exception 'This invite was sent to a different email address' using errcode = '42501';
    end if;
  elsif p_code is null then
    -- Link invites can only be accepted with their code
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;

  -- Already linked to this trainer (active, pending-with-client or archived)? Reuse that link.
  select * into v_existing from public.trainer_clients
   where trainer_id = v_invite.trainer_id and client_id = v_uid
   for update;
  if found then
    update public.trainer_clients set status = 'active'
     where id = v_existing.id
     returning * into v_existing;
    delete from public.trainer_clients where id = v_invite.id;
    return v_existing;
  end if;

  update public.trainer_clients
     set client_id = v_uid, status = 'active'
   where id = v_invite.id
   returning * into v_invite;
  return v_invite;
end;
$$;

-- 5. Decline an email-targeted invite
create or replace function public.decline_trainer_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  update public.trainer_clients
     set status = 'archived'
   where id = p_invite_id
     and status = 'pending'
     and client_id is null
     and v_my_email is not null
     and invite_email = v_my_email;
  if not found then
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;
end;
$$;

-- 6. Either side archives a link (trainer: unlink client / cancel invite; client: disconnect trainer).
--    Archiving immediately revokes trainer access (RLS only honours 'active').
create or replace function public.archive_trainer_link(p_link_id uuid)
returns public.trainer_clients
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  update public.trainer_clients
     set status = 'archived'
   where id = p_link_id
     and (trainer_id = v_uid or client_id = v_uid)
     and status <> 'archived'
  returning * into v_row;
  if not found then
    raise exception 'Link not found' using errcode = 'P0002';
  end if;
  return v_row;
end;
$$;

-- Only signed-in users may call these
revoke all on function public.create_trainer_invite(text) from public, anon;
revoke all on function public.get_trainer_invite_by_code(text) from public, anon;
revoke all on function public.get_my_pending_trainer_invites() from public, anon;
revoke all on function public.accept_trainer_invite(uuid, text) from public, anon;
revoke all on function public.decline_trainer_invite(uuid) from public, anon;
revoke all on function public.archive_trainer_link(uuid) from public, anon;
grant execute on function public.create_trainer_invite(text) to authenticated;
grant execute on function public.get_trainer_invite_by_code(text) to authenticated;
grant execute on function public.get_my_pending_trainer_invites() to authenticated;
grant execute on function public.accept_trainer_invite(uuid, text) to authenticated;
grant execute on function public.decline_trainer_invite(uuid) to authenticated;
grant execute on function public.archive_trainer_link(uuid) to authenticated;
