-- P39.4: the org chart learns who is an admin (person_is_admin), so the chart hides "Block account"
-- for admin accounts, which admin_set_account_blocked refuses anyway (P33.5).
--
-- A new output column means drop and create (CREATE OR REPLACE can't change a function's columns).
-- Both run in this migration's transaction, so there is no moment without the function, and the app
-- in production reads the columns by name, so the extra one is harmless. Otherwise identical to P39.1.
-- Rollback: supabase/rollbacks/p39_4_rollback.sql (back to P39.1's function)

drop function public.admin_list_link_tree();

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
   person_blocked boolean,
   person_is_admin boolean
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
           coalesce(u.banned_until > now(), false) as blocked,
           exists (select 1 from public.app_admins a where a.user_id = p.id) as is_admin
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
         coalesce(pe.is_trainer, false), coalesce(pe.trainer_revoked, false), coalesce(pe.blocked, false),
         coalesce(pe.is_admin, false)
    from links l
    left join people c on c.id = l.coach_id
    left join people pe on pe.id = l.person_id
   order by l.kind, coalesce(l.org_name, c.full_name, c.email, ''), coalesce(pe.full_name, pe.email, l.invite_email, ''), l.link_id;
end;
$function$;

revoke all on function public.admin_list_link_tree() from public, anon;
grant execute on function public.admin_list_link_tree() to authenticated, service_role;
