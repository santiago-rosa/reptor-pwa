-- P39.4: the org chart says who is an admin, so the chart can hide "Block account" for them.
-- Actors: admin A, who also coaches client C (so A appears in the tree); coach K; athlete U.
begin;
\ir _helpers.psql

select plan(7);

select tests.create_user('p394_a', true);
select tests.create_user('p394_k', true);
select tests.create_user('p394_c');
select tests.create_user('p394_u');
insert into public.app_admins (user_id) values (tests.uid('p394_a'));
select tests.make_link('p394_a', 'p394_c');

select tests.act_as('p394_k');
select throws_ok($$ select * from public.admin_list_link_tree() $$, '42501', 'Not allowed', 'A1 still admin-only');

select tests.act_as('p394_a');
select public.admin_create_organization('P394 Gym');
select ok((select person_is_admin from public.admin_list_link_tree() where kind = 'coach' and person_id = tests.uid('p394_a')),
  'F1 the admin, listed as a coach, is flagged');
select ok(not (select person_is_admin from public.admin_list_link_tree() where kind = 'coach' and person_id = tests.uid('p394_k')),
  'F2 another coach is not');
select ok(not (select person_is_admin from public.admin_list_link_tree() where kind = 'coach_client' and person_id = tests.uid('p394_c')),
  'F3 a client is not');
select ok(not (select person_is_admin from public.admin_list_link_tree() where kind = 'unlinked' and person_id = tests.uid('p394_u')),
  'F4 an athlete with no coach is not');
select is((select person_is_admin from public.admin_list_link_tree() where kind = 'gym' and org_name = 'P394 Gym'), false, 'F5 rows without a person say false');

-- The flag matches what the database enforces: an admin can't be blocked (P33.5)
select throws_ok(format('select public.admin_set_account_blocked(%L, true)', tests.uid('p394_a')), '22023', null,
  'E1 blocking a flagged admin is refused, as the flag promises');

select * from finish();
rollback;
