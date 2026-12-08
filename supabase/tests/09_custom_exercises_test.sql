-- P23.1: custom exercises next to the read-only catalog. Owners create, edit and archive their own;
-- active coaches and clients read each other's; anyone who can read a routine or workout using
-- one keeps reading it (history survives an unlink); nobody else can read, reference or change it.
-- Actors: coach K; client C (active with K and B); co-coach B (not linked with K);
-- ex-client X (coached by K, then unlinked); stranger S.
begin;
\ir _helpers.psql

select plan(35);

select tests.create_user('p231_k', true);
select tests.create_user('p231_b', true);
select tests.create_user('p231_c');
select tests.create_user('p231_x');
select tests.create_user('p231_s');
select tests.make_link('p231_k', 'p231_c');
select tests.make_link('p231_b', 'p231_c');
select tests.make_link('p231_k', 'p231_x');

-- ---- Catalog: readable by everyone, writable by no one ----
select tests.act_as('p231_c');
select ok((select count(*) from public.exercises where created_by is null) > 0, 'C1 the catalog is readable');
select is_empty(
  $$ update public.exercises set name = 'Hacked' where id = tests.exercise(1) returning id $$,
  'C2 a user cannot edit a catalog exercise');
select throws_ok(
  $$ delete from public.exercises where id = tests.exercise(1) $$,
  '42501', null, 'C3 a user cannot delete a catalog exercise');
insert into public.exercises (name, muscle_groups, equipment, category, created_by)
values ('C Hold', '["core"]', 'bodyweight', 'strength', null);
select is((select created_by from public.exercises where id = tests.custom_exercise('C Hold')), tests.uid('p231_c'),
  'C4 an insert is always owned by the caller: nobody can add to the catalog');

-- ---- Owner create, edit, archive ----
select tests.act_as('p231_k');
insert into public.exercises (name, muscle_groups, equipment, category)
values ('K Press', '["chest"]', 'machine', 'strength'),
       ('K Row', '["back"]', 'cable', 'strength');
select results_eq(
  $$ select created_by from public.exercises where id = tests.custom_exercise('K Press') $$,
  $$ values (tests.uid('p231_k')) $$,
  'O1 a coach creates an exercise, owned by them');
select isnt_empty(
  $$ update public.exercises set name = 'K Press', equipment = 'smith_machine' where id = tests.custom_exercise('K Press') returning id $$,
  'O2 the owner edits it');
update public.exercises set created_by = tests.uid('p231_c') where id = tests.custom_exercise('K Press');
select is((select created_by from public.exercises where id = tests.custom_exercise('K Press')), tests.uid('p231_k'),
  'O3 ownership cannot be handed over (or turned into catalog)');
select throws_ok(
  $$ update public.exercises set id = gen_random_uuid() where id = tests.custom_exercise('K Row') $$,
  '42501', 'id cannot be changed', 'O4 the id cannot be changed');
select throws_ok(
  $$ delete from public.exercises where id = tests.custom_exercise('K Row') $$,
  '42501', null, 'O5 even the owner cannot hard-delete (archive instead)');
select throws_ok(
  $$ insert into public.exercises (name, muscle_groups, equipment, category) values ('k press', '[]', 'machine', 'strength') $$,
  '23505', null, 'O6 one live exercise per name and owner (case-insensitive)');
select throws_ok(
  $$ insert into public.exercises (name, muscle_groups, equipment, category) values ('  ', '[]', 'machine', 'strength') $$,
  '23514', null, 'O7 a blank name is rejected');
select throws_ok(
  $$ insert into public.exercises (name, muscle_groups, equipment, category) values (repeat('x', 101), '[]', 'machine', 'strength') $$,
  '23514', null, 'O8 a name over 100 characters is rejected');

-- ---- Visibility between linked users ----
select tests.act_as('p231_c');
select isnt_empty($$ select 1 from public.exercises where id = tests.custom_exercise('K Press') $$,
  'V1 an active client reads their coach''s exercise');
select is_empty(
  $$ update public.exercises set name = 'Mine now' where id = tests.custom_exercise('K Press') returning id $$,
  'V2 the client cannot edit the coach''s exercise');
select tests.act_as('p231_k');
select isnt_empty($$ select 1 from public.exercises where id = tests.custom_exercise('C Hold') $$,
  'V3 an active coach reads their client''s exercise');
select tests.act_as('p231_b');
select is_empty($$ select 1 from public.exercises where id = tests.custom_exercise('K Press') $$,
  'V4 a co-coach does not see another coach''s unused exercise');
select tests.act_as('p231_s');
select is_empty($$ select 1 from public.exercises where created_by in (tests.uid('p231_k'), tests.uid('p231_c')) $$,
  'V5 a stranger sees none of them');
select tests.act_as_anon();
select is_empty($$ select 1 from public.exercises where created_by is not null $$,
  'V6 anonymous callers see none of them');

-- ---- Referencing: only catalog, own, or someone you are/were linked with ----
select tests.act_as('p231_s');
insert into public.routines (name, user_id) values ('S Day', tests.uid('p231_s'));
select throws_ok(
  $$ insert into public.routine_exercises (routine_id, exercise_id) values (tests.routine('S Day'), tests.custom_exercise('K Press')) $$,
  '42501', 'Exercise not found', 'G1 a stranger who knows the id cannot add it to a routine');
insert into public.workout_sessions (title, user_id, started_at) values ('S Workout', tests.uid('p231_s'), now());
select throws_ok(
  $$ insert into public.session_exercises (session_id, exercise_id) values (tests.session('S Workout'), tests.custom_exercise('K Press')) $$,
  '42501', 'Exercise not found', 'G2 ... nor log it in a workout');
select lives_ok(
  $$ insert into public.routine_exercises (routine_id, exercise_id) values (tests.routine('S Day'), tests.exercise(1)) $$,
  'G3 catalog exercises can be used by anyone');
select tests.act_as('p231_b');
insert into public.routines (name, user_id) values ('B Day', tests.uid('p231_b'));
select throws_ok(
  $$ insert into public.routine_exercises (routine_id, exercise_id) values (tests.routine('B Day'), tests.custom_exercise('K Press')) $$,
  '42501', 'Exercise not found', 'G4 a co-coach cannot reuse another coach''s exercise');

-- The coach programs it for C; C logs their own exercise and the coach's
select tests.act_as('p231_k');
insert into public.routines (name, user_id) values ('K Day', tests.uid('p231_c'));
select lives_ok(
  $$ insert into public.routine_exercises (routine_id, exercise_id) values (tests.routine('K Day'), tests.custom_exercise('K Press')),
                                                                            (tests.routine('K Day'), tests.custom_exercise('C Hold')) $$,
  'G5 the coach adds their own and the client''s exercise to the client''s routine');
select tests.act_as('p231_c');
insert into public.workout_sessions (title, user_id, started_at, finished_at)
values ('C Workout', tests.uid('p231_c'), now() - interval '1 hour', now());
select lives_ok(
  $$ insert into public.session_exercises (session_id, exercise_id) values (tests.session('C Workout'), tests.custom_exercise('K Press')) $$,
  'G6 the client logs the coach''s exercise');

-- ---- "Used by": whoever can read the routine or workout reads the exercise ----
select tests.act_as('p231_b');
select results_eq(
  $$ select e.name from public.routine_exercises re join public.exercises e on e.id = re.exercise_id
      where re.routine_id = tests.routine('K Day') order by e.name $$,
  $$ values ('C Hold'), ('K Press') $$,
  'U1 a co-coach reads the exercises in the client''s routine');
select results_eq(
  $$ select e.name from public.session_exercises se join public.exercises e on e.id = se.exercise_id
      where se.session_id = tests.session('C Workout') $$,
  $$ values ('K Press') $$,
  'U2 ... and in the client''s workout');

-- ---- History after an unlink ----
select tests.act_as('p231_x');
insert into public.exercises (name, muscle_groups, equipment, category)
values ('X Move', '["glutes"]', 'band', 'strength');
insert into public.workout_sessions (title, user_id, started_at, finished_at)
values ('X Workout', tests.uid('p231_x'), now() - interval '2 hours', now() - interval '1 hour');
insert into public.session_exercises (session_id, exercise_id)
values (tests.session('X Workout'), tests.custom_exercise('K Press')),
       (tests.session('X Workout'), tests.custom_exercise('X Move'));

select tests.act_as_postgres();
update public.trainer_clients set status = 'archived', ended_at = now() where id = tests.link('p231_k', 'p231_x');

select tests.act_as('p231_x');
insert into public.exercises (name, muscle_groups, equipment, category)
values ('X Later', '["calves"]', 'machine', 'strength');
select results_eq(
  $$ select e.name from public.session_exercises se join public.exercises e on e.id = se.exercise_id
      where se.session_id = tests.session('X Workout') order by e.name $$,
  $$ values ('K Press'), ('X Move') $$,
  'H1 after the unlink, the ex-client''s history still shows the coach''s exercise');
select is_empty($$ select 1 from public.exercises where id = tests.custom_exercise('K Row') $$,
  'H2 ... but the ex-client no longer sees the coach''s other exercises');
-- A workout logged offline before the unlink reaches the server afterwards
insert into public.workout_sessions (title, user_id, started_at, finished_at)
values ('X Offline', tests.uid('p231_x'), now() - interval '3 days', now() - interval '3 days' + interval '1 hour');
select lives_ok(
  $$ insert into public.session_exercises (session_id, exercise_id) values (tests.session('X Offline'), tests.custom_exercise('K Press')) $$,
  'H3 a late offline upload with the coach''s exercise still saves');

select tests.act_as('p231_k');
select results_eq(
  $$ select e.name from public.session_exercises se join public.exercises e on e.id = se.exercise_id
      where se.session_id = tests.session('X Workout') order by e.name $$,
  $$ values ('K Press'), ('X Move') $$,
  'H4 the ex-coach still reads the client''s exercises in history from before the unlink (ADR 15)');
select is_empty($$ select 1 from public.exercises where id = tests.custom_exercise('X Later') $$,
  'H5 ... but not the ex-client''s exercises made after it');

-- ---- Archiving keeps everything working ----
update public.exercises set archived_at = now() where id = tests.custom_exercise('K Press');
select lives_ok(
  $$ insert into public.exercises (name, muscle_groups, equipment, category) values ('K Press', '["chest"]', 'machine', 'strength') $$,
  'A1 after archiving, the owner can reuse the name');
select tests.act_as('p231_c');
select results_eq(
  $$ select e.name, e.archived_at is not null from public.routine_exercises re join public.exercises e on e.id = re.exercise_id
      where re.routine_id = tests.routine('K Day') and e.created_by = tests.uid('p231_k') order by 2 $$,
  $$ values ('K Press', true) $$,
  'A2 the client''s routine still shows the archived exercise');
select tests.act_as('p231_x');
select is(
  (select count(*)::int from public.session_exercises se join public.exercises e on e.id = se.exercise_id
    where se.session_id = tests.session('X Workout') and e.archived_at is not null), 1,
  'A3 history still shows the archived exercise');

select tests.act_as('p231_c');
select is_empty(
  $$ update public.exercises set archived_at = null where created_by = tests.uid('p231_k') returning id $$,
  'A4 only the owner archives or restores');

select * from finish();
rollback;
