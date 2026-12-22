-- P35.2: coach invite links. Only the admin creates, lists and revokes them; whoever opens an open
-- link signed in gets Trainer Mode, once. Already-coaches and revoked accounts don't use it up.
-- Actors: admin A; coach K (already a coach); athletes U (uses a link), P (had a pending request),
-- V (second taker, too late), R (coach access revoked by the admin).
begin;
\ir _helpers.psql

select plan(47);

select tests.create_user('p352_a');
select tests.create_user('p352_k', true);
select tests.create_user('p352_u');
select tests.create_user('p352_p');
select tests.create_user('p352_v');
select tests.create_user('p352_r', true);
insert into public.app_admins (user_id) values (tests.uid('p352_a'));

-- The table is out of reach
select tests.act_as('p352_u');
select throws_ok($$ select code from public.coach_invites $$, '42501', null, 'T1 an athlete cannot read invites');
select throws_ok($$ insert into public.coach_invites (label) values ('mine') $$, '42501', null, 'T2 ... nor mint one');
select tests.act_as('p352_k');
select throws_ok($$ select code from public.coach_invites $$, '42501', null, 'T3 a coach cannot read invites either');
select tests.act_as_anon();
select throws_ok($$ select code from public.coach_invites $$, '42501', null, 'T4 anon cannot read invites');

-- Only the admin creates
select tests.act_as('p352_k');
select throws_ok($$ select * from public.admin_create_coach_invite('x') $$, '42501', 'Not allowed', 'C1 a coach cannot create an invite');
select tests.act_as('p352_u');
select throws_ok($$ select * from public.admin_create_coach_invite('x') $$, '42501', 'Not allowed', 'C2 an athlete cannot create an invite');
select tests.act_as_anon();
select throws_ok($$ select * from public.admin_create_coach_invite('x') $$, '42501', null, 'C3 anon cannot create an invite');

select tests.act_as('p352_a');
create temp table inv on commit drop as select 'one'::text as k, * from public.admin_create_coach_invite('  @juan on IG  ');
insert into inv select 'two', * from public.admin_create_coach_invite(null);
insert into inv select 'three', * from public.admin_create_coach_invite('');
insert into inv select 'four', * from public.admin_create_coach_invite('to revoke');
insert into inv select 'five', * from public.admin_create_coach_invite('to expire');
grant select on inv to authenticated, anon;
select is((select label from inv where k = 'one'), '@juan on IG', 'C4 the label is trimmed');
select ok((select label is null from inv where k = 'three'), 'C5 an empty label is stored as none');
select ok((select code ~ '^[0-9A-F]{12}$' from inv where k = 'one'), 'C6 the code is 12 upper-case characters');
select is((select count(distinct code)::int from inv), 5, 'C7 every link has its own code');
select ok((select expires_at between now() + interval '13 days 23 hours' and now() + interval '14 days 1 hour' from inv where k = 'one'),
  'C8 a link expires in 14 days');
select throws_ok($$ select * from public.admin_create_coach_invite(repeat('x', 81)) $$, '23514', null, 'C9 a label over 80 characters is refused');
select tests.act_as_postgres();
select is((select count(*)::int from public.admin_actions where action = 'create_coach_invite' and admin_id = tests.uid('p352_a')), 5,
  'C10 each creation is recorded with the admin');
-- One transaction shares one now(): age link five past its expiry
update public.coach_invites set created_at = now() - interval '20 days', expires_at = now() - interval '1 day'
 where id = (select id from inv where k = 'five');

-- Only the admin lists
select tests.act_as('p352_k');
select throws_ok($$ select * from public.admin_list_coach_invites() $$, '42501', 'Not allowed', 'L1 a coach cannot list invites');
select tests.act_as('p352_a');
select is((select count(*)::int from public.admin_list_coach_invites() where status = 'open'), 4, 'L2 the admin sees the four open links');
select is((select status from public.admin_list_coach_invites() where id = (select id from inv where k = 'five')), 'expired',
  'L3 an expired link reads expired');

-- Revoking
select tests.act_as('p352_k');
select throws_ok(format('select public.admin_revoke_coach_invite(%L)', (select id from inv where k = 'four')), '42501', 'Not allowed',
  'V1 a coach cannot revoke a link');
select tests.act_as('p352_a');
select lives_ok(format('select public.admin_revoke_coach_invite(%L)', (select id from inv where k = 'four')), 'V2 the admin revokes a link');
select lives_ok(format('select public.admin_revoke_coach_invite(%L)', (select id from inv where k = 'four')), 'V3 revoking twice is harmless');
select throws_ok(format('select public.admin_revoke_coach_invite(%L)', gen_random_uuid()), 'P0002', null, 'V4 an unknown link is P0002');
select is((select status from public.admin_list_coach_invites() where id = (select id from inv where k = 'four')), 'revoked',
  'V5 it reads revoked, with when');
select tests.act_as_postgres();
select is((select count(*)::int from public.admin_actions where action = 'revoke_coach_invite'), 1, 'V6 the revocation is recorded once');

-- Looking a link up
select tests.act_as_anon();
select throws_ok(format('select * from public.get_coach_invite(%L)', (select code from inv where k = 'one')), '42501', null,
  'G1 anon cannot look a link up');
select tests.act_as('p352_u');
select is((select status from public.get_coach_invite(lower((select code from inv where k = 'one')) || ' ')), 'open',
  'G2 an open link reads open (any case, spaces trimmed)');
select is((select count(*)::int from public.get_coach_invite('NOPE00000000')), 0, 'G3 an unknown code returns no row');
select is((select status from public.get_coach_invite((select code from inv where k = 'four'))), 'revoked', 'G4 a revoked link says so');
select is((select status from public.get_coach_invite((select code from inv where k = 'five'))), 'expired', 'G5 an expired link says so');

-- Using a link
select throws_ok(format('select public.accept_coach_invite(%L)', (select code from inv where k = 'four')), 'P0002', null,
  'A1 a revoked link cannot be used');
select throws_ok(format('select public.accept_coach_invite(%L)', (select code from inv where k = 'five')), 'P0002', null,
  'A2 an expired link cannot be used');
select throws_ok($$ select public.accept_coach_invite('NOPE00000000') $$, 'P0002', null, 'A3 an unknown code cannot be used');
select is(public.accept_coach_invite((select code from inv where k = 'one')), 'approved', 'A4 an athlete uses an open link');
select is(public.my_coach_access(), 'approved', 'A5 ... and has Trainer Mode');
select ok((select is_trainer from public.profiles where id = tests.uid('p352_u')), 'A6 ... on their profile');
select is((select row(status, used_by_me)::text from public.get_coach_invite((select code from inv where k = 'one'))), '(used,t)',
  'A7 the link now reads used, by them');
select tests.act_as('p352_v');
select is((select row(status, used_by_me)::text from public.get_coach_invite((select code from inv where k = 'one'))), '(used,f)',
  'A8 someone else sees it used, not by them');
select throws_ok(format('select public.accept_coach_invite(%L)', (select code from inv where k = 'one')), 'P0002', null,
  'A9 a used link cannot be used again');
select ok(not (select is_trainer from public.profiles where id = tests.uid('p352_v')), 'A10 ... and the latecomer is not a coach');

-- An existing coach doesn't use a link up
select tests.act_as('p352_k');
select is((select already_coach from public.get_coach_invite((select code from inv where k = 'two'))), true, 'K1 a coach is told they already are');
select throws_ok(format('select public.accept_coach_invite(%L)', (select code from inv where k = 'two')), '23505', null,
  'K2 a coach cannot use a link');
select tests.act_as('p352_a');
select is((select status from public.admin_list_coach_invites() where id = (select id from inv where k = 'two')), 'open', 'K3 ... which stays open');

-- A pending request is settled by the link
select tests.act_as('p352_p');
select is(public.request_coach_access(), 'pending', 'P1 an athlete had asked');
select is(public.accept_coach_invite((select code from inv where k = 'two')), 'approved', 'P2 ... then uses a link');
select tests.act_as('p352_a');
select is((select count(*)::int from public.admin_list_coach_requests() where user_id = tests.uid('p352_p')), 0,
  'P3 their request leaves the admin''s queue');

-- An account whose coach access the admin turned off is refused, and the link stays open
select public.admin_set_trainer_mode(tests.uid('p352_r'), false);
select tests.act_as('p352_r');
select is((select coach_access_revoked from public.get_coach_invite((select code from inv where k = 'three'))), true,
  'R1 a revoked account is told so');
select throws_ok(format('select public.accept_coach_invite(%L)', (select code from inv where k = 'three')), '42501', null,
  'R2 ... and cannot use a link');
select tests.act_as('p352_a');
select is((select row(status, used_by_email)::text from public.admin_list_coach_invites() where id = (select id from inv where k = 'one')),
  '(used,p352_u@test.local)', 'R3 the admin sees who used a link');

select * from finish();
rollback;
