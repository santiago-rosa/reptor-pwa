-- P33.1: admin mode foundation. Only listed admins pass is_admin(); the admin list is invisible
-- and unwritable through the API; admin RPCs refuse everyone else.
-- Actors: admin A, coach K, client C, anon.
begin;
\ir _helpers.psql

select plan(14);

select tests.create_user('p331_a');
select tests.create_user('p331_k', true);
select tests.create_user('p331_c');
select tests.make_link('p331_k', 'p331_c');
insert into public.app_admins (user_id) values (tests.uid('p331_a'));

-- The list itself: no API access at all
select tests.act_as('p331_c');
select throws_ok($$ select * from public.app_admins $$, '42501', null, 'L1 a user cannot read the admin list');
select throws_ok($$ insert into public.app_admins (user_id) values (tests.uid('p331_c')) $$, '42501', null, 'L2 a user cannot make themself admin');
select tests.act_as('p331_a');
select throws_ok($$ select * from public.app_admins $$, '42501', null, 'L3 even an admin cannot read the list through the API');
select throws_ok($$ delete from public.app_admins $$, '42501', null, 'L4 ... nor change it');
select tests.act_as_anon();
select throws_ok($$ select * from public.app_admins $$, '42501', null, 'L5 anon cannot read it');

-- Am I an admin?
select tests.act_as('p331_a');
select is(public.is_app_admin(), true, 'S1 the admin is an admin');
select tests.act_as('p331_k');
select is(public.is_app_admin(), false, 'S2 a coach is not');
select tests.act_as('p331_c');
select is(public.is_app_admin(), false, 'S3 a client is not');
select tests.act_as_anon();
select throws_ok($$ select public.is_app_admin() $$, '42501', null, 'S4 anon cannot ask');

-- The overview RPC
select tests.act_as('p331_k');
select throws_ok($$ select * from public.admin_get_overview() $$, '42501', 'Not allowed', 'O1 a coach cannot read the overview');
select tests.act_as('p331_c');
select throws_ok($$ select * from public.admin_get_overview() $$, '42501', 'Not allowed', 'O2 a client cannot');
select tests.act_as_anon();
select throws_ok($$ select * from public.admin_get_overview() $$, '42501', null, 'O3 anon cannot');

select tests.act_as('p331_a');
select ok((select total_users >= 3 and total_coaches >= 1 and active_links >= 1 from public.admin_get_overview()),
  'O4 the admin reads the whole app''s numbers');
select is((select count(*)::int from public.admin_get_overview()), 1, 'O5 the overview is one row');

select * from finish();
rollback;
