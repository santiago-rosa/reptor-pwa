-- P35.2: coach invite links (Epic 35, option A). The admin creates a single-use link, valid for 14
-- days, to paste in a DM to a coach they recruited. Whoever opens it signed in gets Trainer Mode, with
-- nothing to request or wait for. The admin sees open and recently closed links, and revokes open ones.
--
-- A link is used up only when it actually grants Trainer Mode: an account that is already a coach, or
-- whose coach access the admin turned off (P33.5), is refused and the link stays open.
--
-- Additive only: a new table nobody reads through the API (RLS on, no policies, no privileges, like
-- coach_access_requests), new RPCs, and a wider admin_actions check.
-- Rollback: supabase/rollbacks/p35_2_rollback.sql

create table public.coach_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  -- The admin's own note on who it's for ("@juan on Instagram"); never shown to the invitee
  label text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamp with time zone not null default now(),
  expires_at timestamp with time zone not null default now() + interval '14 days',
  revoked_at timestamp with time zone,
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamp with time zone,
  constraint coach_invites_code_key unique (code),
  constraint coach_invites_label_length check (label is null or char_length(label) <= 80)
);
create index idx_coach_invites_created_by on public.coach_invites using btree (created_by);
create index idx_coach_invites_used_by on public.coach_invites using btree (used_by);

alter table public.coach_invites enable row level security;
revoke all on table public.coach_invites from public, anon, authenticated;

-- The two new actions target the invite's id. The list is P36.1's (create_gym, set_gym_owner) plus them.
alter table public.admin_actions drop constraint admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action in ('revoke_trainer', 'restore_trainer', 'block', 'unblock', 'create_gym', 'set_gym_owner',
                    'create_coach_invite', 'revoke_coach_invite'));

-- One rule for a link's state, shared by the admin list and the invitee's lookup
create function private.coach_invite_status(p_invite public.coach_invites)
 returns text
 language sql
 stable
 set search_path to ''
as $function$
  select case
    when p_invite.used_at is not null then 'used'
    when p_invite.revoked_at is not null then 'revoked'
    when p_invite.expires_at <= now() then 'expired'
    else 'open'
  end;
$function$;
revoke all on function private.coach_invite_status(public.coach_invites) from public, anon;
grant execute on function private.coach_invite_status(public.coach_invites) to authenticated;

-- The caller's coach access was turned off by the admin (P33.5) and is still off
create function private.coach_access_revoked(p_user uuid)
 returns boolean
 language sql
 stable
 security definer
 set search_path to ''
as $function$
  select exists (select 1 from public.coach_access_requests r where r.user_id = p_user and r.status = 'revoked')
     and not coalesce((select p.is_trainer from public.profiles p where p.id = p_user), false);
$function$;
revoke all on function private.coach_access_revoked(uuid) from public, anon;
grant execute on function private.coach_access_revoked(uuid) to authenticated;

-- Admin: a new link. Several can be open at once (one per coach being recruited).
create function public.admin_create_coach_invite(p_label text default null)
 returns table(id uuid, code text, label text, created_at timestamp with time zone, expires_at timestamp with time zone)
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_invite public.coach_invites;
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.coach_invites (label, created_by)
  values (nullif(btrim(coalesce(p_label, '')), ''), (select auth.uid()))
  returning * into v_invite;
  insert into public.admin_actions (admin_id, target_id, action)
  values ((select auth.uid()), v_invite.id, 'create_coach_invite');
  return query select v_invite.id, v_invite.code, v_invite.label, v_invite.created_at, v_invite.expires_at;
end;
$function$;
revoke all on function public.admin_create_coach_invite(text) from public, anon;
grant execute on function public.admin_create_coach_invite(text) to authenticated, service_role;

-- Admin: open links, then links closed (used, revoked, expired) in the last 30 days; newest first
create function public.admin_list_coach_invites()
 returns table(
   id uuid,
   code text,
   label text,
   status text,
   created_at timestamp with time zone,
   expires_at timestamp with time zone,
   closed_at timestamp with time zone,
   used_by uuid,
   used_by_email text,
   used_by_name text
 )
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select i.id, i.code, i.label, s.status, i.created_at, i.expires_at,
         case s.status when 'used' then i.used_at when 'revoked' then i.revoked_at when 'expired' then i.expires_at end,
         i.used_by, p.email, p.full_name
    from public.coach_invites i
    cross join lateral (select private.coach_invite_status(i) as status) s
    left join public.profiles p on p.id = i.used_by
   where s.status = 'open'
      or coalesce(i.used_at, i.revoked_at, i.expires_at) > now() - interval '30 days'
   order by (s.status = 'open') desc, i.created_at desc, i.id;
end;
$function$;
revoke all on function public.admin_list_coach_invites() from public, anon;
grant execute on function public.admin_list_coach_invites() to authenticated, service_role;

-- Admin: turn an open link off. Revoking twice is harmless; a used or unknown link is P0002.
create function public.admin_revoke_coach_invite(p_invite uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.coach_invites i where i.id = p_invite and i.revoked_at is not null and i.used_at is null) then
    return;
  end if;
  update public.coach_invites i set revoked_at = now()
   where i.id = p_invite and i.used_at is null;
  if not found then
    raise exception 'Coach invite not found or already used' using errcode = 'P0002';
  end if;
  insert into public.admin_actions (admin_id, target_id, action)
  values ((select auth.uid()), p_invite, 'revoke_coach_invite');
end;
$function$;
revoke all on function public.admin_revoke_coach_invite(uuid) from public, anon;
grant execute on function public.admin_revoke_coach_invite(uuid) to authenticated, service_role;

-- What a link means for the caller, for the join page. No row for an unknown code. Who created it,
-- its label and who used it are never shown: only whether the caller was the one.
create function public.get_coach_invite(p_code text)
 returns table(status text, used_by_me boolean, already_coach boolean, coach_access_revoked boolean)
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  return query
  select private.coach_invite_status(i),
         i.used_by is not distinct from v_uid,
         coalesce((select p.is_trainer from public.profiles p where p.id = v_uid), false),
         private.coach_access_revoked(v_uid)
    from public.coach_invites i
   where i.code = upper(btrim(coalesce(p_code, '')));
end;
$function$;
revoke all on function public.get_coach_invite(text) from public, anon;
grant execute on function public.get_coach_invite(text) to authenticated, service_role;

-- Use a link: Trainer Mode on, any request marked approved, the link used up. Returns 'approved'.
-- Refused, leaving the link open: already a coach (23505), coach access turned off (42501).
create function public.accept_coach_invite(p_code text)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_invite public.coach_invites;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  -- Locked, so two people opening the same link at once can't both use it
  select * into v_invite from public.coach_invites i
   where i.code = upper(btrim(coalesce(p_code, ''))) for update;
  if not found or private.coach_invite_status(v_invite) <> 'open' then
    raise exception 'This coach invite is no longer valid' using errcode = 'P0002';
  end if;
  if coalesce((select p.is_trainer from public.profiles p where p.id = v_uid), false) then
    raise exception 'Trainer Mode is already on' using errcode = '23505';
  end if;
  if private.coach_access_revoked(v_uid) then
    raise exception 'Coach access was turned off for this account' using errcode = '42501';
  end if;
  update public.profiles p set is_trainer = true where p.id = v_uid;
  insert into public.coach_access_requests as r (user_id, status, decided_at)
  values (v_uid, 'approved', now())
  on conflict on constraint coach_access_requests_pkey do update
    set status = 'approved', decided_at = now(), decided_by = null;
  update public.coach_invites i set used_by = v_uid, used_at = now() where i.id = v_invite.id;
  return 'approved';
end;
$function$;
revoke all on function public.accept_coach_invite(text) from public, anon;
grant execute on function public.accept_coach_invite(text) to authenticated, service_role;
