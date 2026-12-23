-- P39.1: the admin org chart's data (Epic 39). One admin-only RPC returns every active link in
-- Reptor as flat rows, for the app to build the tree: gyms with their owner, coaches and members;
-- coaches with their clients and pending invites; and athletes with no coach and no gym.
-- Metadata only (names, emails, roles, dates, flags), never workout contents.
--
-- Additive only: one new function. Rollback: supabase/rollbacks/p39_1_rollback.sql
--
-- Row kinds:
--   gym             one per gym (so a gym with no owner yet still shows)       org_*
--   gym_owner|gym_coach|gym_member  an active membership                       org_* + person_*
--   coach           one per account with Trainer Mode, or with active or pending links as coach
--                   (so a coach with no clients still shows)                   person_*
--   coach_client    an active coach ↔ client link                              coach_* + person_* + link_id
--   pending_invite  an unanswered invite (email or link-only)                   coach_* + invite_email + link_id
--   unlinked        an account that is no coach, no one's client and in no gym  person_*
-- linked_on: when the gym was created, the person joined it, the account signed up, or the invite
-- was created (trainer_clients doesn't record when an invite was accepted).

create function public.admin_list_link_tree()
 returns table(
   kind text,
   link_id uuid,
   org_id uuid,
   org_name text,
   coach_id uuid,
   coach_email text,
   coach_name text,
   person_id uuid,
   person_email text,
   person_name text,
   invite_email text,
   linked_on timestamp with time zone,
   person_is_trainer boolean,
   person_trainer_revoked boolean,
   person_blocked boolean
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
  with people as (
    select p.id, p.email, p.full_name, p.is_trainer, p.created_at,
           private.coach_access_revoked(p.id) as trainer_revoked,
           coalesce(u.banned_until > now(), false) as blocked
      from public.profiles p
      left join auth.users u on u.id = p.id
  ),
  links as (
    -- gyms
    select 'gym'::text as kind, null::uuid as link_id, o.id as org_id, o.name as org_name,
           null::uuid as coach_id, null::uuid as person_id, null::text as invite_email, o.created_at as linked_on
      from public.organizations o
    union all
    -- gym memberships
    select 'gym_' || m.role, null, o.id, o.name, null, m.user_id, null, m.joined_at
      from public.organization_members m
      join public.organizations o on o.id = m.org_id
     where m.status = 'active'
    union all
    -- coaches, with or without clients
    select 'coach', null, null, null, null, pp.id, null, pp.created_at
      from people pp
     where pp.is_trainer
        or exists (select 1 from public.trainer_clients tc
                    where tc.trainer_id = pp.id and tc.status in ('active', 'pending'))
    union all
    -- coach ↔ client
    select 'coach_client', tc.id, null, null, tc.trainer_id, tc.client_id, null, tc.created_at
      from public.trainer_clients tc
     where tc.status = 'active' and tc.client_id is not null
    union all
    -- pending invites (a client id is set once the invitee has an account)
    select 'pending_invite', tc.id, null, null, tc.trainer_id, tc.client_id, tc.invite_email, tc.created_at
      from public.trainer_clients tc
     where tc.status = 'pending'
    union all
    -- athletes with no coach and no gym (the admins themselves aren't listed here)
    select 'unlinked', null, null, null, null, pp.id, null, pp.created_at
      from people pp
     where not pp.is_trainer
       and not exists (select 1 from public.trainer_clients tc
                        where tc.status in ('active', 'pending')
                          and (tc.client_id = pp.id or tc.trainer_id = pp.id))
       and not exists (select 1 from public.organization_members m
                        where m.user_id = pp.id and m.status = 'active')
       and not exists (select 1 from public.app_admins a where a.user_id = pp.id)
  )
  select l.kind, l.link_id, l.org_id, l.org_name,
         l.coach_id, c.email, c.full_name,
         l.person_id, pe.email, pe.full_name,
         l.invite_email, l.linked_on,
         coalesce(pe.is_trainer, false), coalesce(pe.trainer_revoked, false), coalesce(pe.blocked, false)
    from links l
    left join people c on c.id = l.coach_id
    left join people pe on pe.id = l.person_id
   order by l.kind, coalesce(l.org_name, c.full_name, c.email, ''), coalesce(pe.full_name, pe.email, l.invite_email, ''), l.link_id;
end;
$function$;

revoke all on function public.admin_list_link_tree() from public, anon;
grant execute on function public.admin_list_link_tree() to authenticated, service_role;
