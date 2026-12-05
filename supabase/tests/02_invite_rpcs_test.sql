-- P17.2: trainer invite RPCs (create / look up / pending / accept / decline / archive).
-- Actors: non-trainer N, trainer T, second trainer T2, client C, unconfirmed user X, unrelated user U, anon.
begin;
\ir _helpers.psql

select plan(32);

select tests.create_user('p17_n');
select tests.create_user('p17_t', true);
select tests.create_user('p17_t2', true);
select tests.create_user('p17_c');
select tests.create_user('p17_x', false, false);
select tests.create_user('p17_u');

-- create_trainer_invite
select tests.act_as('p17_n');
select throws_ok($$ select public.create_trainer_invite(null) $$, '42501', 'Trainer Mode is not enabled', 'a non-trainer cannot invite');

select tests.act_as('p17_t');
select throws_ok($$ select public.create_trainer_invite('not-an-email') $$, '22023', 'Invalid email address', 'an invalid email is refused');
select throws_ok($$ select public.create_trainer_invite('P17_T@test.local') $$, '22023', 'You cannot invite yourself', 'self-invites are refused');
create temp table inv as select * from public.create_trainer_invite('  P17_C@Test.Local ');
grant select on inv to authenticated;
select is((select invite_email from inv), 'p17_c@test.local', 'the invite email is normalized');
select is((select status from inv), 'pending', 'a new invite is pending');
select is((select id from public.create_trainer_invite('p17_c@test.local')), (select id from inv), 'inviting the same email again reuses the pending invite');
create temp table linkinv as select * from public.create_trainer_invite(null);
grant select on linkinv to authenticated;
select is((select invite_email from linkinv), null, 'a link invite has no email');
create temp table xinv as select * from public.create_trainer_invite('p17_x@test.local');
grant select on xinv to authenticated;

-- Lookups
select tests.act_as('p17_c');
select is((select count(*)::int from public.get_my_pending_trainer_invites()), 1, 'the invitee sees the pending email invite');
select is((select trainer_name from public.get_my_pending_trainer_invites()), 'p17_t', 'with the trainer''s name');
select results_eq(
  $$ select requires_email, email_matches, is_own_invite from public.get_trainer_invite_by_code((select lower(invite_code) from inv)) $$,
  $$ values (true, true, false) $$, 'lookup by code (case-insensitive) reports the email match');
select tests.act_as('p17_u');
select is((select count(*)::int from public.get_my_pending_trainer_invites()), 0, 'another user sees no pending invites');
select tests.act_as('p17_x');
select is((select count(*)::int from public.get_my_pending_trainer_invites()), 0, 'an unconfirmed email sees no pending invites');
select throws_ok($$ select public.accept_trainer_invite((select id from xinv)) $$, '42501', null, 'an unconfirmed email cannot accept its invite');

-- accept_trainer_invite
select tests.act_as('p17_u');
select throws_ok($$ select public.accept_trainer_invite((select id from inv)) $$, '42501', 'This invite was sent to a different email address', 'the wrong account cannot accept an email invite');
select throws_ok($$ select public.accept_trainer_invite(null, (select invite_code from inv)) $$, '42501', null, 'not even with the code');
select throws_ok($$ select public.accept_trainer_invite((select id from linkinv)) $$, 'P0002', null, 'a link invite cannot be accepted by id');
select throws_ok($$ select public.accept_trainer_invite() $$, '22023', null, 'accept needs an id or a code');
select tests.act_as('p17_t');
select throws_ok($$ select public.accept_trainer_invite(null, (select invite_code from linkinv)) $$, '22023', 'You cannot accept your own invite', 'a trainer cannot accept their own invite');

select tests.act_as('p17_c');
select is((select status from public.accept_trainer_invite((select id from inv))), 'active', 'the invitee accepts');
select is((select count(*)::int from public.trainer_clients where client_id = tests.uid('p17_c') and status = 'active'), 1, 'the link is active');

-- Already linked
select tests.act_as('p17_t');
select throws_ok($$ select public.create_trainer_invite('p17_c@test.local') $$, '23505', 'This athlete is already your client', 'an active client cannot be re-invited');

-- Link invites are single-use
select tests.act_as('p17_u');
select is((select status from public.accept_trainer_invite(null, (select invite_code from linkinv))), 'active', 'anyone with the link can accept it once');
select tests.act_as('p17_n');
select throws_ok($$ select public.accept_trainer_invite(null, (select invite_code from linkinv)) $$, 'P0002', null, 'a used link cannot be accepted again');
select is((select count(*)::int from public.get_trainer_invite_by_code((select invite_code from linkinv))), 0, 'a used link is invisible to others');

-- A second trainer for the same client: links don't overwrite each other
select tests.act_as('p17_t2');
create temp table inv2 as select * from public.create_trainer_invite('p17_c@test.local');
grant select on inv2 to authenticated;
select tests.act_as('p17_c');
select lives_ok($$ select public.decline_trainer_invite((select id from inv2)) $$, 'the invitee declines');
select is((select count(*)::int from public.trainer_clients where client_id = tests.uid('p17_c') and status = 'active'), 1, 'declining doesn''t touch the other link');
select tests.act_as('p17_t2');
select is((select status from public.trainer_clients where id = (select id from inv2)), 'archived', 'the trainer sees the declined invite as archived');

-- archive_trainer_link: either side, nobody else
select tests.act_as('p17_n');
select throws_ok($$ select public.archive_trainer_link(tests.link('p17_t', 'p17_c')) $$, 'P0002', null, 'a stranger cannot archive a link');
select tests.act_as('p17_c');
select is((select status from public.archive_trainer_link(tests.link('p17_t', 'p17_c'))), 'archived', 'the client archives the link');
select isnt((select ended_at from public.trainer_clients where id = tests.link('p17_t', 'p17_c')), null, 'archiving sets ended_at');

-- Re-accepting reactivates the original row instead of duplicating it
select tests.act_as('p17_t');
create temp table relink as select * from public.create_trainer_invite(null);
grant select on relink to authenticated;
select tests.act_as('p17_c');
select is((select id from public.accept_trainer_invite(null, (select invite_code from relink))), tests.link('p17_t', 'p17_c'), 're-linking reactivates the original link');

-- anon cannot call the RPCs at all
select tests.act_as_anon();
select throws_ok($$ select public.create_trainer_invite(null) $$, '42501', null, 'anon cannot execute the invite RPCs');

select * from finish();
rollback;
