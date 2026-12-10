-- P24.4: workout_sessions.feeling (1-5) and feeling_note, the athlete's "How did you feel?".
-- Actors: client C with active coach T, ex-coach X (unlinked after the workout), stranger S.
begin;
\ir _helpers.psql

select plan(12);

select col_is_null('public', 'workout_sessions', 'feeling', 'the rating is optional');
select col_is_null('public', 'workout_sessions', 'feeling_note', 'the note is optional');

select tests.create_user('p244_c');
select tests.create_user('p244_t', true);
select tests.create_user('p244_x', true);
select tests.create_user('p244_s');
select tests.make_link('p244_t', 'p244_c');
select tests.make_link('p244_x', 'p244_c');

select tests.act_as('p244_c');
insert into public.workout_sessions (title, user_id, started_at, finished_at, feeling, feeling_note) values
  ('P244 Rated', tests.uid('p244_c'), now() - interval '2 hours', now() - interval '1 hour', 4, 'Slept badly');
-- An older app never sends a rating
insert into public.workout_sessions (title, user_id, started_at, finished_at) values
  ('P244 Unrated', tests.uid('p244_c'), now() - interval '3 hours', now() - interval '2 hours');
select results_eq(
  $$ select title, feeling, feeling_note from public.workout_sessions where title like 'P244 %' order by title $$,
  $$ values ('P244 Rated'::text, 4::smallint, 'Slept badly'::text), ('P244 Unrated', null, null) $$,
  'the athlete saves a rating and note; a workout without one stays null');

select throws_ok($$ update public.workout_sessions set feeling = 0 where id = tests.session('P244 Unrated') $$,
  '23514', null, 'a rating below 1 is refused');
select throws_ok($$ update public.workout_sessions set feeling = 6 where id = tests.session('P244 Unrated') $$,
  '23514', null, 'a rating above 5 is refused');
select throws_ok($$ update public.workout_sessions set feeling_note = repeat('x', 501) where id = tests.session('P244 Unrated') $$,
  '23514', null, 'a note longer than 500 characters is refused');
select lives_ok($$ update public.workout_sessions set feeling = 1, feeling_note = repeat('x', 500) where id = tests.session('P244 Unrated') $$,
  'a rating of 1 with a 500-character note is accepted');

-- A re-sync upsert that leaves the rating out (older app) keeps it
insert into public.workout_sessions (id, title, user_id, started_at, finished_at)
select id, title, user_id, started_at, finished_at from public.workout_sessions where id = tests.session('P244 Rated')
on conflict (id) do update set title = excluded.title, finished_at = excluded.finished_at;
select results_eq(
  $$ select feeling, feeling_note from public.workout_sessions where id = tests.session('P244 Rated') $$,
  $$ values (4::smallint, 'Slept badly'::text) $$,
  'an upsert without the rating keeps the stored one');

select public.archive_trainer_link(tests.link('p244_x', 'p244_c'));

-- Coaches read it, but can't write it
select tests.act_as('p244_t');
select is((select feeling from public.workout_sessions where id = tests.session('P244 Rated')), 4::smallint, 'the active coach reads the rating');
update public.workout_sessions set feeling = 1, feeling_note = 'Coach rewrite' where id = tests.session('P244 Rated');
select tests.act_as('p244_c');
select results_eq(
  $$ select feeling, feeling_note from public.workout_sessions where id = tests.session('P244 Rated') $$,
  $$ values (4::smallint, 'Slept badly'::text) $$,
  'a coach cannot change the rating (writes are owner-only)');

select tests.act_as('p244_x');
select is((select feeling_note from public.workout_sessions where id = tests.session('P244 Rated')), 'Slept badly',
  'an ex-coach still reads the rating on workouts from before the unlink');

select tests.act_as('p244_s');
select is((select count(*)::int from public.workout_sessions where title like 'P244 %'), 0, 'a stranger reads nothing');

select * from finish();
rollback;
