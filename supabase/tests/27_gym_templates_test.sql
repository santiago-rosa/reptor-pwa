-- P36.5a: gym templates, owned by the gym (user_id null). The gym's staff write and edit them, only
-- the owner deletes, members and outsiders never see them, assigning copies one into a current
-- member's gym plans, and personal and gym templates never mix (rule 11).
-- Actors: admin AD; owner O; coaches K, K2 and X (X leaves); member M; S, a stranger coach;
-- P, K's personal client (not in the gym).
begin;
\ir _helpers.psql

select plan(39);

select tests.create_user('p365_ad');
select tests.create_user('p365_o');
select tests.create_user('p365_k', true);
select tests.create_user('p365_k2', true);
select tests.create_user('p365_x', true);
select tests.create_user('p365_m');
select tests.create_user('p365_s', true);
select tests.create_user('p365_p');
insert into public.app_admins (user_id) values (tests.uid('p365_ad'));
select tests.act_as('p365_ad');
select public.admin_create_organization('Template Gym', 'p365_o@test.local');
select tests.act_as_postgres();
create temp table gym as select id from public.organizations where created_by = tests.uid('p365_ad');
grant select on gym to authenticated;
insert into public.organization_members (org_id, user_id, role)
select (select id from gym), tests.uid(l), r from (values ('p365_k', 'coach'), ('p365_k2', 'coach'), ('p365_x', 'coach'), ('p365_m', 'member')) v(l, r);
select tests.make_link('p365_k', 'p365_p');
select tests.act_as('p365_k');
insert into public.exercises (name, muscle_groups, equipment, category) values ('P365 K Sled', '["legs"]', 'machine', 'strength');
-- K's personal template, for the rule-11 checks
insert into public.plans (name, user_id, is_template) values ('K personal tpl', tests.uid('p365_k'), true);

-- Writing: the gym's staff, owner-less
select lives_ok($$ insert into public.plans (name, user_id, org_id, is_template) values ('Gym 12-week', null, (select id from gym), true) $$,
  'W1 a gym coach creates a gym template plan, in no one''s account');
select is((select created_by from public.plans where name = 'Gym 12-week'), tests.uid('p365_k'), 'W2 ... credited to them');
select lives_ok($$ insert into public.routines (name, user_id, org_id, is_template, plan_id) values ('Tpl day 1', null, (select id from gym), true, tests.gym_template_plan('Gym 12-week')) $$,
  'W3 ... files a template routine into it');
select lives_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min) values (tests.gym_template_routine('Tpl day 1'), tests.exercise(), 3, 8) $$,
  'W4 ... with a catalog exercise');
select lives_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min, order_index) values (tests.gym_template_routine('Tpl day 1'), tests.custom_exercise('P365 K Sled'), 3, 10, 1) $$,
  'W5 ... and their own custom exercise');
select lives_ok($$ insert into public.routines (name, user_id, org_id, is_template) values ('Tpl mobility', null, (select id from gym), true) $$,
  'W6 ... and a loose template routine');
select tests.act_as('p365_k2');
select isnt_empty($$ update public.plans set name = 'Gym 12-week v2' where name = 'Gym 12-week' returning id $$, 'W7 another coach edits it (shared)');
select lives_ok($$ delete from public.routine_exercises where routine_id = tests.gym_template_routine('Tpl day 1') $$, 'W8 ... clears a template routine another coach wrote');
select lives_ok($$ insert into public.routine_exercises (routine_id, exercise_id, sets, reps_min) values (tests.gym_template_routine('Tpl day 1'), tests.custom_exercise('P365 K Sled'), 4, 8) $$,
  'W9 ... and saves it again with that coach''s custom exercise');
select is((select created_by from public.plans where name = 'Gym 12-week v2'), tests.uid('p365_k'), 'W10 editing keeps the author''s credit');

-- Refused writes
select throws_ok($$ insert into public.plans (name, user_id, org_id, is_template) values ('In my account', tests.uid('p365_k2'), (select id from gym), true) $$,
  '22023', 'A gym template belongs to the gym, not to a person', 'R1 a gym template can''t sit in a person''s account');
select tests.act_as('p365_m');
select throws_ok($$ insert into public.plans (name, user_id, org_id, is_template) values ('Member tpl', null, (select id from gym), true) $$, '42501', null,
  'R2 a member cannot write gym templates');
select tests.act_as('p365_s');
select throws_ok($$ insert into public.plans (name, user_id, org_id, is_template) values ('Stranger tpl', null, (select id from gym), true) $$, '42501', null,
  'R3 nor a stranger');
select throws_ok($$ insert into public.plans (name, user_id, is_template) values ('Orphan', null, true) $$, '42501', null,
  'R4 nobody creates an owner-less personal template');

-- Reading
select tests.act_as('p365_o');
select is((select count(*)::int from public.plans where org_id = (select id from gym) and is_template), 1, 'V1 the owner sees the gym''s templates');
select tests.act_as('p365_k2');
select is((select count(*)::int from public.routines where org_id = (select id from gym) and is_template), 2, 'V2 every coach sees them');
select tests.act_as('p365_m');
select is((select count(*)::int from public.plans where is_template), 0, 'V3 a member never sees templates');
select tests.act_as('p365_s');
select is((select count(*)::int from public.routines where name like 'Tpl %'), 0, 'V4 nor a stranger');
select tests.act_as('p365_k');
select is((select array_agg(name)::text from public.plans where user_id = tests.uid('p365_k') and is_template), '{"K personal tpl"}',
  'V5 gym templates never show among a coach''s personal templates');

-- Assigning
select tests.act_as('p365_k2');
create temp table copy as select public.clone_gym_plan_to_member(tests.gym_template_plan('Gym 12-week v2'), tests.uid('p365_m')) as id;
grant select on copy to authenticated;
select tests.act_as_postgres();
select is((select (user_id = tests.uid('p365_m'), org_id = (select id from gym), is_template, created_by = tests.uid('p365_k2'))::text
           from public.plans where id = (select id from copy)), '(t,t,f,t)',
  'A1 assigning copies the template into the member''s gym plans, credited to the coach who assigned it');
select is((select count(*)::int from public.routines where plan_id = (select id from copy) and org_id = (select id from gym)), 1, 'A2 ... with its routines');
select is((select count(*)::int from public.routine_exercises re join public.routines r on r.id = re.routine_id where r.plan_id = (select id from copy)), 1,
  'A3 ... and their exercises');
select tests.act_as('p365_k');
select lives_ok($$ select public.clone_gym_routine_to_member(tests.gym_template_routine('Tpl mobility'), tests.uid('p365_m')) $$, 'A4 a loose template routine is assigned too');
select throws_ok($$ select public.clone_gym_plan_to_member(tests.gym_template_plan('Gym 12-week v2'), tests.uid('p365_p')) $$, '42501', 'Not a current member of this gym',
  'A5 never to someone outside the gym');
select tests.act_as('p365_m');
select is((select count(*)::int from public.plans where name = 'Gym 12-week v2' and not is_template), 1, 'A6 the member sees the assigned plan');
select is((select count(*)::int from public.exercises where name = 'P365 K Sled'), 1, 'A7 ... and the coach''s custom exercise in it');
select is((select count(*)::int from public.plans where id = tests.gym_template_plan('Gym 12-week v2')), 0, 'A8 ... but still not the template itself');
select tests.act_as('p365_s');
select throws_ok($$ select public.clone_gym_plan_to_member(tests.gym_template_plan('Gym 12-week v2'), tests.uid('p365_m')) $$, 'P0002', 'Template not found',
  'A9 a stranger can''t assign what they can''t see');

-- Rule 11: personal and gym templates never mix
select tests.act_as('p365_k');
select throws_ok($$ select public.clone_plan_to_client(tests.gym_template_plan('Gym 12-week v2'), tests.uid('p365_p')) $$, 'P0002', 'Template not found',
  'X1 a gym template can''t go to a personal client');
select throws_ok($$ select public.clone_gym_plan_to_member(tests.plan('K personal tpl'), tests.uid('p365_m')) $$, 'P0002', 'Template not found',
  'X2 a personal template can''t go to a gym member');

-- Deleting is the owner's
select is_empty($$ delete from public.routines where name = 'Tpl mobility' and is_template returning id $$, 'D1 a coach cannot delete a gym template');
select tests.act_as('p365_o');
select isnt_empty($$ delete from public.routines where name = 'Tpl mobility' and is_template returning id $$, 'D2 the owner can');
select tests.act_as('p365_m');
select is((select count(*)::int from public.routines where name = 'Tpl mobility'), 1, 'D3 the member''s assigned copy stays');

-- Leaving and owner changes
select tests.act_as_postgres();
update public.organization_members set status = 'left', left_at = now() where user_id = tests.uid('p365_x');
select tests.act_as('p365_x');
select is((select count(*)::int from public.plans where is_template and org_id is not null), 0, 'L1 a coach who left sees no gym templates');
select throws_ok($$ select public.clone_gym_plan_to_member(tests.gym_template_plan('Gym 12-week v2'), tests.uid('p365_m')) $$, 'P0002', 'Template not found',
  'L2 ... nor assigns them');
select is_empty($$ update public.plans set name = 'X edit' where is_template and org_id is not null returning id $$, 'L3 ... nor edits them');
select tests.act_as('p365_ad');
select public.admin_set_organization_owner((select id from gym), 'p365_k2@test.local');
select tests.act_as('p365_o');
select is((select count(*)::int from public.plans where is_template and org_id = (select id from gym)), 1, 'L4 after an owner change, the old owner (now a coach) still sees them');
select is_empty($$ delete from public.plans where is_template and org_id = (select id from gym) returning id $$, 'L5 ... but no longer deletes them');
select tests.act_as('p365_k2');
select isnt_empty($$ delete from public.plans where is_template and org_id = (select id from gym) returning id $$, 'L6 the new owner does: the library belongs to the gym');

select * from finish();
rollback;
