-- P36.2: joining and leaving gyms. Owner links (coach expires in 7 days, member doesn't), joining
-- (a coach link switches Trainer Mode on), names inside a gym, leaving and removing.
-- Actors: admin AD; owner O; K (an athlete who joins as coach); M and M2 (join as members);
-- R (coach access revoked by the admin); S (a stranger coach); P (K's personal client, no gym).
begin;
\ir _helpers.psql

select plan(51);

select tests.create_user('p362_ad');
select tests.create_user('p362_o');
select tests.create_user('p362_k');
select tests.create_user('p362_m');
select tests.create_user('p362_m2');
select tests.create_user('p362_r');
select tests.create_user('p362_s', true);
select tests.create_user('p362_p');
insert into public.app_admins (user_id) values (tests.uid('p362_ad'));
insert into public.coach_access_requests (user_id, status) values (tests.uid('p362_r'), 'revoked');
select tests.act_as('p362_ad');
select public.admin_create_organization('Join Gym', 'p362_o@test.local');
select tests.act_as_postgres();
create temp table gym as select id from public.organizations where created_by = tests.uid('p362_ad');
grant select on gym to authenticated;

-- Links: only the owner makes them
select tests.act_as('p362_s');
select throws_ok($$ select public.create_organization_invite((select id from gym), 'member') $$, '42501', 'Only the gym owner can do this', 'L1 a stranger cannot create a gym link');
select tests.act_as_anon();
select throws_ok($$ select public.create_organization_invite((select id from gym), 'member') $$, '42501', null, 'L2 nor anon');
select tests.act_as('p362_o');
select throws_ok($$ select public.create_organization_invite((select id from gym), 'owner') $$, '22023', null, 'L3 there is no owner link');
create temp table first_coach as select * from public.create_organization_invite((select id from gym), 'coach');
create temp table member_link as select * from public.create_organization_invite((select id from gym), 'member');
select ok((select expires_at between now() + interval '6 days 23 hours' and now() + interval '7 days 1 minute' from first_coach), 'L4 a coach link expires in 7 days');
select is((select expires_at from member_link), null, 'L5 a member link does not expire');
create temp table coach_link as select * from public.create_organization_invite((select id from gym), 'coach');
select is((select count(*)::int from public.organization_invites where org_id = (select id from gym) and revoked_at is null), 2,
  'L6 a new coach link replaces the old one: one live link per role');
select isnt((select code from coach_link), (select code from first_coach), 'L7 ... with a new code');
grant select on first_coach, member_link, coach_link to authenticated;

-- Looking a link up
select tests.act_as('p362_k');
select is((select array_agg(code)::text from public.organization_invites), null, 'V1 only the owner sees the gym''s links');
select is((select (org_name, role, usable, my_role)::text from public.get_organization_invite((select code from coach_link))),
  '("Join Gym",coach,t,)', 'V2 anyone signed in sees what a link offers');
select is((select usable from public.get_organization_invite(lower((select code from first_coach)))), false, 'V3 a replaced link is no longer usable');
select is((select count(*)::int from public.get_organization_invite('NOPE00000000')), 0, 'V4 an unknown code shows nothing');
select tests.act_as_anon();
select throws_ok($$ select * from public.get_organization_invite((select code from member_link)) $$, null, null, 'V5 anon cannot look links up');

-- Joining
select tests.act_as('p362_k');
select throws_ok($$ select public.join_organization((select code from first_coach)) $$, 'P0002', 'This gym link is no longer valid', 'J1 a replaced link cannot be used');
select is(public.join_organization((select code from coach_link)), 'coach', 'J2 an athlete joins as a coach');
select is(public.my_coach_access(), 'approved', 'J3 ... and Trainer Mode is on, without asking the admin');
select is((select my_role from public.get_organization_invite((select code from member_link))), 'coach', 'J4 the join page knows they are in');
select throws_ok($$ select public.join_organization((select code from member_link)) $$, '23505', 'You are already in this gym', 'J5 joining twice is refused');
select tests.act_as('p362_m');
select is(public.join_organization((select code from member_link)), 'member', 'J6 an athlete joins as a member');
select is(public.my_coach_access(), 'none', 'J7 ... with no Trainer Mode');
select tests.act_as('p362_m2');
select is(public.join_organization((select code from member_link)), 'member', 'J8 the member link is reusable (front-desk QR)');
select tests.act_as('p362_r');
select is((select coach_access_revoked from public.get_organization_invite((select code from coach_link))), true, 'J9 the join page knows coach access was revoked');
select throws_ok($$ select public.join_organization((select code from coach_link)) $$, '42501', 'Coach access was turned off for this account',
  'J10 a coach link cannot undo the admin''s revoke');
select is(public.my_coach_access(), 'revoked', 'J11 ... coach access stays revoked');
select tests.act_as_postgres();
update public.organization_invites set expires_at = now() - interval '1 minute' where code = (select code from coach_link);
select tests.act_as('p362_s');
select throws_ok($$ select public.join_organization((select code from coach_link)) $$, 'P0002', 'This gym link is no longer valid', 'J12 an expired link cannot be used');
select tests.act_as('p362_o');
select throws_ok($$ select public.join_organization((select code from member_link)) $$, '23505', 'You are already in this gym', 'J13 the owner cannot join their own gym again');

-- Names inside the gym
select tests.act_as('p362_o');
select is((select count(*)::int from public.profiles where id in (tests.uid('p362_k'), tests.uid('p362_m'), tests.uid('p362_m2'))), 3,
  'N1 the owner reads everyone in the gym');
select tests.act_as('p362_k');
select is((select count(*)::int from public.profiles where id in (tests.uid('p362_o'), tests.uid('p362_m'), tests.uid('p362_m2'))), 3,
  'N2 a gym coach reads everyone in the gym');
select tests.act_as('p362_m');
select is((select count(*)::int from public.profiles where id in (tests.uid('p362_o'), tests.uid('p362_k'))), 2, 'N3 a member reads the gym''s staff');
select is((select count(*)::int from public.profiles where id = tests.uid('p362_m2')), 0, 'N4 ... but never another member');
select tests.act_as('p362_s');
select is((select count(*)::int from public.profiles where id in (tests.uid('p362_o'), tests.uid('p362_m'))), 0, 'N5 a stranger reads nobody in the gym');
-- Personal coaching is untouched: K's personal client is not a gym matter
select tests.act_as_postgres();
select tests.make_link('p362_k', 'p362_p');
select tests.act_as('p362_m');
select is((select count(*)::int from public.profiles where id = tests.uid('p362_p')), 0, 'N6 a member cannot see a gym coach''s personal client');
select tests.act_as('p362_o');
select is((select count(*)::int from public.profiles where id = tests.uid('p362_p')), 0, 'N7 ... nor can the owner');

-- Leaving
select tests.act_as('p362_o');
select throws_ok($$ select public.leave_organization((select id from gym)) $$, '22023', 'The owner cannot leave the gym', 'X1 the owner cannot leave');
select tests.act_as('p362_m');
select lives_ok($$ select public.leave_organization((select id from gym)) $$, 'X2 a member leaves');
select is((select count(*)::int from public.organizations), 0, 'X3 ... and no longer reads the gym');
select is((select count(*)::int from public.profiles where id = tests.uid('p362_k')), 0, 'X4 ... nor its staff');
select throws_ok($$ select public.leave_organization((select id from gym)) $$, 'P0002', 'You are not in this gym', 'X5 leaving twice is refused');
select tests.act_as('p362_k');
select is((select count(*)::int from public.profiles where id = tests.uid('p362_m')), 1, 'X6 staff still read an ex-member''s name (history, P36.6)');
select tests.act_as('p362_m');
select is(public.join_organization((select code from member_link)), 'member', 'X7 an ex-member can rejoin with a live link');

-- Removing
select tests.act_as('p362_k');
select throws_ok($$ select public.remove_organization_member((select id from gym), tests.uid('p362_m')) $$, '42501', 'Only the gym owner can do this',
  'D1 a coach cannot remove people');
select tests.act_as('p362_o');
select lives_ok($$ select public.remove_organization_member((select id from gym), tests.uid('p362_m')) $$, 'D2 the owner removes a member');
select lives_ok($$ select public.remove_organization_member((select id from gym), tests.uid('p362_k')) $$, 'D3 ... and a coach');
select throws_ok($$ select public.remove_organization_member((select id from gym), tests.uid('p362_o')) $$, 'P0002', 'Not someone the owner can remove',
  'D4 the owner cannot remove themselves');
select throws_ok($$ select public.remove_organization_member((select id from gym), tests.uid('p362_s')) $$, 'P0002', 'Not someone the owner can remove',
  'D5 ... nor someone not in the gym');
select tests.act_as('p362_k');
select is((select count(*)::int from public.organizations), 0, 'D6 a removed coach loses the gym at once');
select is(public.my_coach_access(), 'approved', 'D7 ... but keeps Trainer Mode for their own clients');
select is((select count(*)::int from public.trainer_clients where trainer_id = tests.uid('p362_k') and status = 'active'), 1,
  'D8 ... and their personal client');

-- Revoking a link and the log
select tests.act_as('p362_s');
select throws_ok($$ select public.revoke_organization_invite((select id from member_link)) $$, '42501', 'Only the gym owner can do this', 'R1 only the owner turns links off');
select tests.act_as('p362_o');
select lives_ok($$ select public.revoke_organization_invite((select id from member_link)) $$, 'R2 the owner turns the member link off');
select tests.act_as('p362_s');
select throws_ok($$ select public.join_organization((select code from member_link)) $$, 'P0002', 'This gym link is no longer valid', 'R3 ... and it stops working');
select tests.act_as_postgres();
select is((select array_agg(action order by id)::text from public.organization_actions where org_id = (select id from gym) and action in ('join', 'leave', 'remove')),
  '{join,join,join,leave,join,remove,remove}', 'R4 joins, leaves and removals are recorded');

select * from finish();
rollback;
