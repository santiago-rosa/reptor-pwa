-- P33.5: the admin revokes / restores Trainer Mode and blocks / unblocks accounts.
-- Revoking pauses every coach-side access; the client keeps the coach's plans; restoring brings
-- everything back. Blocking bans the account in Supabase Auth and ends its sessions.
-- Actors: admin A (and admin A2); coach K with client C; athlete U.
begin;
\ir _helpers.psql

select plan(43);

select tests.create_user('p335_a');
select tests.create_user('p335_a2');
select tests.create_user('p335_k', true);
select tests.create_user('p335_c');
select tests.create_user('p335_u');
insert into public.app_admins (user_id) values (tests.uid('p335_a')), (tests.uid('p335_a2'));
select tests.make_link('p335_k', 'p335_c');
insert into public.workout_sessions (title, user_id, finished_at) values ('C workout', tests.uid('p335_c'), now());
select tests.act_as('p335_k');
insert into public.plans (name, user_id) values ('K plan for C', tests.uid('p335_c'));
-- An open invite link from K, for later
select tests.act_as_postgres();
insert into public.trainer_clients (trainer_id, invite_code) values (tests.uid('p335_k'), 'P335CODE');

-- Only the admin acts
select tests.act_as('p335_k');
select throws_ok($$ select public.admin_set_trainer_mode(tests.uid('p335_u'), true) $$, '42501', 'Not allowed', 'N1 a coach cannot grant Trainer Mode');
select throws_ok($$ select public.admin_set_account_blocked(tests.uid('p335_u'), true) $$, '42501', 'Not allowed', 'N2 a coach cannot block anyone');
select tests.act_as('p335_u');
select throws_ok($$ select public.admin_set_trainer_mode(tests.uid('p335_u'), true) $$, '42501', 'Not allowed', 'N3 an athlete cannot make themselves a coach');
select throws_ok($$ select public.admin_set_account_blocked(tests.uid('p335_k'), true) $$, '42501', 'Not allowed', 'N4 an athlete cannot block');
select tests.act_as_anon();
select throws_ok($$ select public.admin_set_trainer_mode(tests.uid('p335_u'), true) $$, '42501', null, 'N5 anon cannot');
select throws_ok($$ select public.admin_set_account_blocked(tests.uid('p335_u'), true) $$, '42501', null, 'N6 anon cannot');
select tests.act_as('p335_k');
select throws_ok($$ select * from public.admin_actions $$, '42501', null, 'N7 nobody reads the audit log through the API');

-- Before: the coach sees the client's data
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p335_c')), 1, 'B1 an active coach reads the client''s workouts');
select is((select count(*)::int from public.plans where user_id = tests.uid('p335_c')), 1, 'B2 ... and their plan for the client');

-- Revoke
select tests.act_as('p335_a');
select is(public.admin_set_trainer_mode(tests.uid('p335_k'), false), false, 'R1 the admin revokes Trainer Mode');
select throws_ok($$ select public.admin_set_trainer_mode(gen_random_uuid(), false) $$, 'P0002', 'Account not found', 'R2 an unknown account is refused');
select is((select (is_trainer, blocked)::text from public.admin_list_coaches() where coach_id = tests.uid('p335_k')), '(f,f)',
  'R3 a revoked coach stays in the coaches list, marked off');
select is((select is_trainer from public.admin_get_coach(tests.uid('p335_k'))), false, 'R4 ... and in their detail');

select tests.act_as('p335_k');
select is(public.my_coach_access(), 'revoked', 'R5 the coach reads revoked');
select is(public.request_coach_access(), 'revoked', 'R6 ... and cannot simply ask again');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p335_c')), 0, 'R7 a revoked coach reads no client workouts');
select is((select count(*)::int from public.plans where user_id = tests.uid('p335_c')), 0, 'R8 ... nor their plans for the client');
select is_empty($$ update public.plans set name = 'Hijack' where user_id = tests.uid('p335_c') returning id $$, 'R9 ... nor edits them');
select throws_ok($$ insert into public.plans (name, user_id) values ('New for C', tests.uid('p335_c')) $$, '42501', null,
  'R10 ... nor writes new ones');
select throws_ok($$ select public.create_trainer_invite(null) $$, '42501', 'Trainer Mode is not enabled', 'R11 ... nor invites');
select throws_ok($$ select public.review_client_session(tests.session('C workout'), 'Nice', true) $$, 'P0002', 'Workout not found',
  'R12 ... nor leaves feedback (coaching RPCs refuse too)');

select tests.act_as('p335_c');
select is((select count(*)::int from public.plans where user_id = tests.uid('p335_c')), 1, 'R13 the client keeps the coach''s plan');
select is((select count(*)::int from public.trainer_clients where client_id = tests.uid('p335_c') and status = 'active'), 1,
  'R14 ... and the link, untouched');

select tests.act_as('p335_u');
select throws_ok($$ select public.accept_trainer_invite(null, 'P335CODE') $$, 'P0002', 'Invite not found or no longer valid',
  'R15 a revoked coach''s invite link no longer works');

-- Restore
select tests.act_as('p335_a');
select is(public.admin_set_trainer_mode(tests.uid('p335_k'), true), true, 'S1 the admin restores Trainer Mode');
select tests.act_as('p335_k');
select is(public.my_coach_access(), 'approved', 'S2 the coach reads approved');
select is((select count(*)::int from public.workout_sessions where user_id = tests.uid('p335_c')), 1, 'S3 the coach reads the client''s workouts again');
select is((select count(*)::int from public.plans where user_id = tests.uid('p335_c')), 1, 'S4 ... and their plan');
select tests.act_as('p335_u');
select lives_ok($$ select public.accept_trainer_invite(null, 'P335CODE') $$, 'S5 the invite link works again');

-- The admin can also grant Trainer Mode directly
select tests.act_as('p335_a');
select is(public.admin_set_trainer_mode(tests.uid('p335_c'), true), true, 'G1 the admin grants Trainer Mode without a request');
select tests.act_as_postgres();
select ok((select is_trainer from public.profiles where id = tests.uid('p335_c')), 'G2 ... and it is on');

-- Block
insert into auth.sessions (id, user_id) values (gen_random_uuid(), tests.uid('p335_u'));
select tests.act_as('p335_a');
select is(public.admin_set_account_blocked(tests.uid('p335_u'), true), true, 'K1 the admin blocks an account');
select throws_ok($$ select public.admin_set_account_blocked(tests.uid('p335_a2'), true) $$, '22023', 'An admin cannot be blocked',
  'K2 another admin cannot be blocked');
select throws_ok($$ select public.admin_set_account_blocked(tests.uid('p335_a'), true) $$, '22023', 'An admin cannot be blocked',
  'K3 ... nor yourself');
select throws_ok($$ select public.admin_set_account_blocked(gen_random_uuid(), true) $$, 'P0002', 'Account not found',
  'K4 an unknown account is refused');
select tests.act_as_postgres();
select ok((select banned_until > now() + interval '100 years' from auth.users where id = tests.uid('p335_u')), 'K5 the account is banned in Auth');
select is((select count(*)::int from auth.sessions where user_id = tests.uid('p335_u')), 0, 'K6 its sessions are ended');
select tests.act_as('p335_a');
select is(public.admin_set_account_blocked(tests.uid('p335_k'), true), true, 'K7 a coach can be blocked too');
select is((select blocked from public.admin_get_coach(tests.uid('p335_k'))), true, 'K8 the coach detail says blocked');
select is(public.admin_set_account_blocked(tests.uid('p335_u'), false), false, 'K9 unblocking');
select tests.act_as_postgres();
select is((select banned_until from auth.users where id = tests.uid('p335_u')), null, 'K10 ... clears the ban');

-- Audit log
select is((select array_agg(action order by id)::text from public.admin_actions
           where target_id in (tests.uid('p335_k'), tests.uid('p335_u'), tests.uid('p335_c'))),
  '{revoke_trainer,restore_trainer,restore_trainer,block,block,unblock}', 'L1 every action is recorded, in order');
select is((select count(distinct admin_id)::int from public.admin_actions where target_id = tests.uid('p335_k')), 1,
  'L2 ... with the admin who did it');

select * from finish();
rollback;
