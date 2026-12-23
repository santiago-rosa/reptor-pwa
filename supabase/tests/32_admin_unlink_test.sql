-- P39.3: the admin unlinks from the org chart, with the same effect as the people's own unlink.
-- Actors: admin A; coach K with client C (and a session before the unlink); gym "P393 Iron" owned
-- by O with coach GK and member M; K's pending email invite and link-only invite; client D, whose
-- link to K is never touched.
begin;
\ir _helpers.psql

select plan(34);

select tests.create_user('p393_a');
select tests.create_user('p393_k', true);
select tests.create_user('p393_c');
select tests.create_user('p393_d');
select tests.create_user('p393_o');
select tests.create_user('p393_gk', true);
select tests.create_user('p393_m');
insert into public.app_admins (user_id) values (tests.uid('p393_a'));
select tests.make_link('p393_k', 'p393_c');
select tests.make_link('p393_k', 'p393_d');
insert into public.trainer_clients (trainer_id, invite_email) values (tests.uid('p393_k'), 'p393.new@mail.test');
insert into public.trainer_clients (trainer_id, invite_code) values (tests.uid('p393_k'), 'P393LINKONLY');
insert into public.workout_sessions (title, user_id, started_at) values ('Before unlink', tests.uid('p393_c'), now() - interval '2 hours');
select tests.act_as('p393_a');
select public.admin_create_organization('P393 Iron', 'p393_o@test.local');
select tests.act_as_postgres();
insert into public.organization_members (org_id, user_id, role)
select o.id, tests.uid(v.l), v.r from public.organizations o, (values ('p393_gk', 'coach'), ('p393_m', 'member')) v(l, r)
 where o.name = 'P393 Iron';

create temp table ids on commit drop as
select (select id from public.trainer_clients where trainer_id = tests.uid('p393_k') and client_id = tests.uid('p393_c')) as link_c,
       (select id from public.trainer_clients where trainer_id = tests.uid('p393_k') and client_id = tests.uid('p393_d')) as link_d,
       (select id from public.trainer_clients where invite_email = 'p393.new@mail.test') as inv_email,
       (select id from public.trainer_clients where invite_code = 'P393LINKONLY') as inv_link,
       (select id from public.organizations where name = 'P393 Iron') as gym;
grant select on ids to authenticated, anon;

-- Only the admin
select tests.act_as('p393_k');
select throws_ok(format('select public.admin_end_trainer_link(%L)', (select link_c from ids)), '42501', 'Not allowed', 'N1 a coach cannot use the admin unlink');
select throws_ok(format('select public.admin_cancel_trainer_invite(%L)', (select inv_email from ids)), '42501', 'Not allowed', 'N2 ... nor cancel invites as admin');
select tests.act_as('p393_o');
select throws_ok(format('select public.admin_remove_organization_member(%L, %L)', (select gym from ids), tests.uid('p393_m')), '42501', 'Not allowed',
  'N3 a gym owner cannot use the admin removal');
select tests.act_as('p393_c');
select throws_ok(format('select public.admin_end_trainer_link(%L)', (select link_c from ids)), '42501', 'Not allowed', 'N4 the client cannot either');
select tests.act_as_anon();
select throws_ok(format('select public.admin_end_trainer_link(%L)', (select link_c from ids)), '42501', null, 'N5 nor anon');
select tests.act_as_postgres();
select is((select status from public.trainer_clients where id = (select link_c from ids)), 'active', 'N6 nothing changed');

-- Coach ↔ client
select tests.act_as('p393_a');
select lives_ok(format('select public.admin_end_trainer_link(%L)', (select link_c from ids)), 'L1 the admin ends K and C''s link');
select tests.act_as_postgres();
select is((select status from public.trainer_clients where id = (select link_c from ids)), 'archived', 'L2 the link is archived');
select isnt((select ended_at from public.trainer_clients where id = (select link_c from ids)), null, 'L3 ... with an end date');
select is((select status from public.trainer_clients where id = (select link_d from ids)), 'active', 'L4 K''s other client is untouched');
insert into public.workout_sessions (title, user_id, started_at) values ('After unlink', tests.uid('p393_c'), now() + interval '1 hour');
select tests.act_as('p393_k');
select results_eq($$ select title from public.workout_sessions where user_id = tests.uid('p393_c') $$, $$ values ('Before unlink') $$,
  'L5 K keeps read-only access to the workouts before the unlink, not after (as after their own unlink)');
select tests.act_as('p393_a');
select throws_ok(format('select public.admin_end_trainer_link(%L)', (select link_c from ids)), 'P0002', null, 'L6 ending it again is P0002');
select throws_ok(format('select public.admin_end_trainer_link(%L)', (select inv_email from ids)), 'P0002', null, 'L7 a pending invite is not a link to end');
select throws_ok(format('select public.admin_end_trainer_link(%L)', gen_random_uuid()), 'P0002', null, 'L8 an unknown link is P0002');
select is((select count(*)::int from public.admin_list_link_tree() where kind = 'coach_client' and person_id = tests.uid('p393_c')), 0,
  'L9 C leaves K''s branch of the org chart');
select is((select count(*)::int from public.admin_list_link_tree() where kind = 'unlinked' and person_id = tests.uid('p393_c')), 1,
  'L10 ... and is now an athlete with no coach');

-- Gym
select throws_ok(format('select public.admin_remove_organization_member(%L, %L)', (select gym from ids), tests.uid('p393_o')), 'P0002',
  'The owner cannot be removed: change the owner instead', 'G1 the owner cannot be removed');
select lives_ok(format('select public.admin_remove_organization_member(%L, %L)', (select gym from ids), tests.uid('p393_gk')), 'G2 the admin removes the gym coach');
select lives_ok(format('select public.admin_remove_organization_member(%L, %L)', (select gym from ids), tests.uid('p393_m')), 'G3 ... and the member');
select tests.act_as_postgres();
select is((select string_agg(status || ':' || (left_at is not null)::text, ',' order by role) from public.organization_members
            where org_id = (select gym from ids) and user_id in (tests.uid('p393_gk'), tests.uid('p393_m'))), 'left:true,left:true',
  'G4 both left, with a date, like an owner removal');
select is((select status from public.organization_members where org_id = (select gym from ids) and user_id = tests.uid('p393_o')), 'active', 'G5 the owner stays');
select ok((select is_trainer from public.profiles where id = tests.uid('p393_gk')), 'G6 the removed coach keeps Trainer Mode');
select is((select count(*)::int from public.organization_actions where org_id = (select gym from ids) and action = 'remove' and detail = 'reptor'
            and actor_id = tests.uid('p393_a')), 2, 'G7 the gym''s log records both removals as Reptor''s');
select tests.act_as('p393_o');
select is((select count(*)::int from public.list_organization_actions((select gym from ids), 50) where action = 'remove' and detail = 'reptor'), 2,
  'G8 the owner sees them in the activity log');
select tests.act_as('p393_a');
select throws_ok(format('select public.admin_remove_organization_member(%L, %L)', (select gym from ids), tests.uid('p393_m')), 'P0002', 'Not in this gym',
  'G9 removing again is P0002');
select throws_ok(format('select public.admin_remove_organization_member(%L, %L)', (select gym from ids), tests.uid('p393_d')), 'P0002', 'Not in this gym',
  'G10 someone never in the gym is P0002');

-- Pending invites
select lives_ok(format('select public.admin_cancel_trainer_invite(%L)', (select inv_email from ids)), 'I1 the admin cancels the email invite');
select lives_ok(format('select public.admin_cancel_trainer_invite(%L)', (select inv_link from ids)), 'I2 ... and the link-only invite');
select tests.act_as_postgres();
select is((select count(*)::int from public.trainer_clients where id in ((select inv_email from ids), (select inv_link from ids)) and status = 'archived'), 2,
  'I3 both are archived');
select tests.act_as('p393_c');
select throws_ok($$ select public.accept_trainer_invite(null, 'P393LINKONLY') $$, 'P0002', null, 'I4 the cancelled link no longer works');
select tests.act_as('p393_a');
select throws_ok(format('select public.admin_cancel_trainer_invite(%L)', (select link_d from ids)), 'P0002', null, 'I5 an accepted link must be unlinked, not cancelled');
select is((select count(*)::int from public.admin_list_link_tree() where kind = 'pending_invite' and coach_id = tests.uid('p393_k')), 0,
  'I6 K has no pending invites left in the org chart');

-- The record
select tests.act_as_postgres();
select is((select string_agg(action, ',' order by action) from public.admin_actions where admin_id = tests.uid('p393_a')
            and action in ('end_trainer_link', 'remove_from_gym', 'cancel_trainer_invite')),
  'cancel_trainer_invite,cancel_trainer_invite,end_trainer_link,remove_from_gym,remove_from_gym', 'R1 every admin unlink is recorded once');
select is((select count(*)::int from public.admin_actions where action = 'end_trainer_link' and target_id = (select link_c from ids)), 1,
  'R2 ... with what it targeted');

select * from finish();
rollback;
