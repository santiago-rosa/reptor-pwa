-- P39.3: the admin unlinks from the org chart (Epic 39). Three admin-only RPCs with the same state
-- changes as the people's own: a coach ↔ client link is archived like archive_trainer_link (the coach
-- keeps read-only history before ended_at, ADR 15); a gym coach or member leaves like
-- remove_organization_member (left_at, ADR 52); a pending invite is cancelled like a coach
-- archiving their own pending row. Nothing is deleted. A gym's owner can't be removed (change the
-- owner instead, P36.1).
--
-- Every unlink is recorded in admin_actions. A gym removal is also recorded in the gym's own log,
-- with detail = 'reptor' so the owner's activity log says Reptor did it.
--
-- Additive only: three new functions and a wider admin_actions check.
-- Rollback: supabase/rollbacks/p39_3_rollback.sql

-- The list is P35.2's plus the three unlinks (their targets: the link id, the person, the invite id)
alter table public.admin_actions drop constraint admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action in ('revoke_trainer', 'restore_trainer', 'block', 'unblock', 'create_gym', 'set_gym_owner',
                    'create_coach_invite', 'revoke_coach_invite',
                    'end_trainer_link', 'remove_from_gym', 'cancel_trainer_invite'));

-- Admin: end an active coach ↔ client link
create function public.admin_end_trainer_link(p_link uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.trainer_clients tc
     set status = 'archived', ended_at = now()
   where tc.id = p_link and tc.status = 'active';
  if not found then
    raise exception 'Link not found or already ended' using errcode = 'P0002';
  end if;
  insert into public.admin_actions (admin_id, target_id, action) values ((select auth.uid()), p_link, 'end_trainer_link');
end;
$function$;
revoke all on function public.admin_end_trainer_link(uuid) from public, anon;
grant execute on function public.admin_end_trainer_link(uuid) to authenticated, service_role;

-- Admin: remove a coach or member from a gym. The owner is refused.
create function public.admin_remove_organization_member(p_org uuid, p_user uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.organization_members m
             where m.org_id = p_org and m.user_id = p_user and m.status = 'active' and m.role = 'owner') then
    raise exception 'The owner cannot be removed: change the owner instead' using errcode = 'P0002';
  end if;
  update public.organization_members m set status = 'left', left_at = now()
   where m.org_id = p_org and m.user_id = p_user and m.status = 'active';
  if not found then
    raise exception 'Not in this gym' using errcode = 'P0002';
  end if;
  insert into public.organization_actions (org_id, actor_id, target_id, action, detail) values (p_org, v_admin, p_user, 'remove', 'reptor');
  insert into public.admin_actions (admin_id, target_id, action) values (v_admin, p_user, 'remove_from_gym');
end;
$function$;
revoke all on function public.admin_remove_organization_member(uuid, uuid) from public, anon;
grant execute on function public.admin_remove_organization_member(uuid, uuid) to authenticated, service_role;

-- Admin: cancel a pending invite (email or link-only); an accepted one must be unlinked instead
create function public.admin_cancel_trainer_invite(p_invite uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.trainer_clients tc
     set status = 'archived', ended_at = now()
   where tc.id = p_invite and tc.status = 'pending';
  if not found then
    raise exception 'Invite not found or no longer pending' using errcode = 'P0002';
  end if;
  insert into public.admin_actions (admin_id, target_id, action) values ((select auth.uid()), p_invite, 'cancel_trainer_invite');
end;
$function$;
revoke all on function public.admin_cancel_trainer_invite(uuid) from public, anon;
grant execute on function public.admin_cancel_trainer_invite(uuid) to authenticated, service_role;
