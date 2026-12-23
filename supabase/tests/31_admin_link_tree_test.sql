-- P39.1: the admin org chart's data. Only the admin reads it; it lists every active link, one row
-- per link, plus gyms, coaches and athletes with no coach, and never ended links.
-- World: admin A. Gym "P391 Iron" owned by O, with coach GK and member M; gym "P391 Empty" with no owner.
-- Personal coach K with clients C1 and C2, a pending email invite and a link-only invite, and an
-- archived link to X. GK also coaches C1 personally (C1 has two coaches). K0: a coach with no clients.
-- L left the gym. U: never linked. R: coach access revoked by the admin. B: blocked.
begin;
\ir _helpers.psql

select plan(29);

select tests.create_user('p391_a');
select tests.create_user('p391_o');
select tests.create_user('p391_gk', true);
select tests.create_user('p391_m');
select tests.create_user('p391_k', true);
select tests.create_user('p391_c1');
select tests.create_user('p391_c2');
select tests.create_user('p391_x');
select tests.create_user('p391_k0', true);
select tests.create_user('p391_l');
select tests.create_user('p391_u');
select tests.create_user('p391_r', true);
select tests.create_user('p391_b');
insert into public.app_admins (user_id) values (tests.uid('p391_a'));

select tests.act_as('p391_a');
select public.admin_create_organization('P391 Iron', 'p391_o@test.local');
select public.admin_create_organization('P391 Empty');
select public.admin_set_trainer_mode(tests.uid('p391_r'), false);
select tests.act_as_postgres();
insert into public.organization_members (org_id, user_id, role)
select o.id, tests.uid(v.l), v.r from public.organizations o, (values ('p391_gk', 'coach'), ('p391_m', 'member'), ('p391_l', 'member')) v(l, r)
 where o.name = 'P391 Iron';
update public.organization_members set status = 'left', left_at = now() where user_id = tests.uid('p391_l');
select tests.make_link('p391_k', 'p391_c1');
select tests.make_link('p391_k', 'p391_c2');
select tests.make_link('p391_gk', 'p391_c1');
select tests.make_link('p391_k', 'p391_x', 'archived');
insert into public.trainer_clients (trainer_id, invite_email) values (tests.uid('p391_k'), 'new.client@mail.test');
insert into public.trainer_clients (trainer_id) values (tests.uid('p391_k'));
update auth.users set banned_until = now() + interval '100 years' where id = tests.uid('p391_b');

-- Only the admin
select tests.act_as('p391_k');
select throws_ok($$ select * from public.admin_list_link_tree() $$, '42501', 'Not allowed', 'A1 a coach cannot read the tree');
select tests.act_as('p391_c1');
select throws_ok($$ select * from public.admin_list_link_tree() $$, '42501', 'Not allowed', 'A2 an athlete cannot read the tree');
select tests.act_as_anon();
select throws_ok($$ select * from public.admin_list_link_tree() $$, '42501', null, 'A3 anon cannot read the tree');

select tests.act_as('p391_a');
create temp table t on commit drop as select * from public.admin_list_link_tree();
grant select on t to authenticated;
create temp view mine as select * from t
 where coalesce(org_name, '') like 'P391%' or coalesce(person_email, coach_email, invite_email, '') like 'p391%' or invite_email = 'new.client@mail.test'
    or (kind = 'pending_invite' and coach_id = tests.uid('p391_k'));
grant select on mine to authenticated;

-- Gyms
select is((select count(*)::int from mine where kind = 'gym'), 2, 'G1 both gyms are listed');
select is((select count(*)::int from mine where kind like 'gym\_%' and org_name = 'P391 Empty'), 0, 'G2 the empty gym has no people');
select is((select person_email from mine where kind = 'gym_owner' and org_name = 'P391 Iron'), 'p391_o@test.local', 'G3 the owner, under their gym');
select is((select person_email from mine where kind = 'gym_coach'), 'p391_gk@test.local', 'G4 the gym coach');
select is((select person_email from mine where kind = 'gym_member'), 'p391_m@test.local', 'G5 the member; the one who left is not listed');
select ok((select linked_on is not null and org_id is not null from mine where kind = 'gym_member'), 'G6 a membership carries its gym and join date');

-- Coaches and their clients
select set_eq($$ select person_email from mine where kind = 'coach' $$,
  array['p391_gk@test.local', 'p391_k@test.local', 'p391_k0@test.local'], 'K1 every coach is listed, one with no clients too, not the revoked one');
select set_eq($$ select coach_email || '>' || person_email from mine where kind = 'coach_client' $$,
  array['p391_k@test.local>p391_c1@test.local', 'p391_k@test.local>p391_c2@test.local', 'p391_gk@test.local>p391_c1@test.local'],
  'K2 one row per active link: C1 under both coaches, no archived link');
select ok((select bool_and(link_id is not null) from mine where kind = 'coach_client'), 'K3 each link carries its id, to unlink it later');
select is((select person_name from mine where kind = 'coach_client' and person_email = 'p391_c2@test.local'), 'p391_c2', 'K4 names come with the emails');
select is((select count(*)::int from mine where kind = 'pending_invite'), 2, 'K5 both pending invites are listed');
select is((select count(*)::int from mine where kind = 'pending_invite' and invite_email = 'new.client@mail.test'), 1, 'K6 the email invite shows its address');
select is((select count(*)::int from mine where kind = 'pending_invite' and invite_email is null and person_id is null), 1, 'K7 the link-only invite has no address');
select ok((select bool_and(coach_id = tests.uid('p391_k')) from mine where kind = 'pending_invite'), 'K8 invites sit under their coach');

-- Athletes with no coach and no gym
select set_eq($$ select person_email from mine where kind = 'unlinked' $$,
  array['p391_x@test.local', 'p391_l@test.local', 'p391_u@test.local', 'p391_r@test.local', 'p391_b@test.local'],
  'U1 unlinked: the ex-client, the one who left the gym, the never-linked, the revoked coach and the blocked one');
select is((select count(*)::int from mine where kind = 'unlinked' and person_email = 'p391_a@test.local'), 0, 'U2 the admin is not listed as an athlete');
select is((select count(*)::int from mine where kind = 'unlinked' and person_email in ('p391_c1@test.local', 'p391_m@test.local', 'p391_o@test.local', 'p391_k0@test.local')), 0,
  'U3 clients, gym people and coaches are not unlinked');

-- Badges
select ok((select person_trainer_revoked from mine where kind = 'unlinked' and person_email = 'p391_r@test.local'), 'B1 the revoked coach is flagged');
select ok((select person_blocked from mine where kind = 'unlinked' and person_email = 'p391_b@test.local'), 'B2 the blocked account is flagged');
select ok(not (select person_blocked or person_trainer_revoked from mine where kind = 'unlinked' and person_email = 'p391_u@test.local'), 'B3 an ordinary athlete has no flags');
select ok((select person_is_trainer from mine where kind = 'gym_coach'), 'B4 a gym coach shows Trainer Mode on');

-- Metadata only
select is((select count(*)::int from information_schema.routines r
            join information_schema.parameters p on p.specific_name = r.specific_name
           where r.routine_name = 'admin_list_link_tree' and p.parameter_mode = 'OUT'
             and p.parameter_name similar to '%(weight|reps|notes|session|routine|plan)%'), 0,
  'M1 no workout, routine or plan contents among the columns');

-- The world changes, the tree follows
select tests.act_as_postgres();
update public.trainer_clients set status = 'archived', ended_at = now()
 where trainer_id = tests.uid('p391_k') and client_id = tests.uid('p391_c2');
select tests.act_as('p391_a');
select is((select count(*)::int from public.admin_list_link_tree() where kind = 'coach_client' and person_email = 'p391_c2@test.local'), 0,
  'W1 an ended link leaves the tree');
select is((select count(*)::int from public.admin_list_link_tree() where kind = 'unlinked' and person_email = 'p391_c2@test.local'), 1,
  'W2 ... and the client becomes unlinked');
select is((select count(*)::int from public.admin_list_link_tree() where kind = 'coach_client' and person_email = 'p391_c1@test.local'), 2,
  'W3 C1 still has both coaches');
select tests.act_as_postgres();
update public.profiles set is_trainer = false where id = tests.uid('p391_k0');
select tests.act_as('p391_a');
select is((select count(*)::int from public.admin_list_link_tree() where kind = 'unlinked' and person_email = 'p391_k0@test.local'), 1,
  'W4 a coach with no clients who loses Trainer Mode becomes an athlete with no coach');

select * from finish();
rollback;
