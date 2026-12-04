-- =============================================================================
-- Baseline: the full live schema as of 2026-12-04 (after P18.2), rebuilt from the
-- live catalog through MCP (TEST.1). Replaces the partial history now kept in
-- supabase/migrations_archive/. New migrations go on top of this file.
-- Data is not included: supabase/seed.sql seeds the exercise catalog only.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Schemas
-- ---------------------------------------------------------------------------
create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.exercises (
  id uuid default gen_random_uuid() not null,
  name text not null,
  muscle_groups jsonb default '[]'::jsonb not null,
  equipment text not null,
  category text not null,
  name_es text,
  name_en text
);

create table public.profiles (
  id uuid not null,
  email text not null,
  full_name text,
  is_trainer boolean default false not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.plans (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  name text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  created_by uuid default auth.uid(),
  is_template boolean default false not null
);

create table public.routines (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  plan_id uuid,
  "order" integer default 0 not null,
  name text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  created_by uuid default auth.uid(),
  is_template boolean default false not null
);

create table public.routine_exercises (
  id uuid default gen_random_uuid() not null,
  routine_id uuid not null,
  exercise_id uuid not null,
  "order" integer default 0 not null,
  sets integer default 3 not null,
  reps_min integer default 8 not null,
  reps_max integer,
  order_index integer default 0
);

create table public.workout_sessions (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  routine_id uuid,
  started_at timestamp with time zone default now() not null,
  finished_at timestamp with time zone,
  title text
);

create table public.session_exercises (
  id uuid default gen_random_uuid() not null,
  session_id uuid not null,
  exercise_id uuid not null,
  "order" integer default 0 not null,
  order_index integer default 0
);

create table public.session_sets (
  id uuid default gen_random_uuid() not null,
  session_exercise_id uuid not null,
  weight_kg numeric not null,
  reps integer not null,
  completed_at timestamp with time zone default now() not null,
  is_completed boolean default false,
  set_number integer default 1,
  rpe numeric(3,1)
);

create table public.trainer_clients (
  id uuid default gen_random_uuid() not null,
  trainer_id uuid not null,
  client_id uuid,
  invite_email text,
  invite_code text default upper(substr(replace((gen_random_uuid())::text, '-'::text, ''::text), 1, 12)) not null,
  status text default 'pending'::text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  ended_at timestamp with time zone
);

-- ---------------------------------------------------------------------------
-- Primary keys, unique and check constraints
-- ---------------------------------------------------------------------------
alter table public.exercises add constraint exercises_pkey primary key (id);
alter table public.plans add constraint plans_pkey primary key (id);
alter table public.plans add constraint plans_template_self_authored check (((not is_template) or (created_by = user_id)));
alter table public.profiles add constraint profiles_pkey primary key (id);
alter table public.routine_exercises add constraint routine_exercises_pkey primary key (id);
alter table public.routines add constraint routines_pkey primary key (id);
alter table public.routines add constraint routines_template_self_authored check (((not is_template) or (created_by = user_id)));
alter table public.session_exercises add constraint session_exercises_pkey primary key (id);
alter table public.session_sets add constraint session_sets_pkey primary key (id);
alter table public.session_sets add constraint session_sets_rpe_check check (((rpe >= (1)::numeric) and (rpe <= (10)::numeric)));
alter table public.trainer_clients add constraint trainer_clients_active_has_client check (((status <> 'active'::text) or (client_id is not null)));
alter table public.trainer_clients add constraint trainer_clients_invite_code_key unique (invite_code);
alter table public.trainer_clients add constraint trainer_clients_not_self check ((trainer_id <> client_id));
alter table public.trainer_clients add constraint trainer_clients_pkey primary key (id);
alter table public.trainer_clients add constraint trainer_clients_status_check check ((status = any (array['pending'::text, 'active'::text, 'archived'::text])));
alter table public.workout_sessions add constraint workout_sessions_pkey primary key (id);

-- ---------------------------------------------------------------------------
-- Foreign keys
-- ---------------------------------------------------------------------------
alter table public.plans add constraint plans_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;
alter table public.profiles add constraint profiles_id_fkey foreign key (id) references auth.users(id) on delete cascade;
alter table public.routine_exercises add constraint routine_exercises_exercise_id_fkey foreign key (exercise_id) references public.exercises(id);
alter table public.routine_exercises add constraint routine_exercises_routine_id_fkey foreign key (routine_id) references public.routines(id) on delete cascade;
alter table public.routines add constraint routines_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;
alter table public.routines add constraint routines_plan_id_fkey foreign key (plan_id) references public.plans(id) on delete set null;
alter table public.session_exercises add constraint session_exercises_exercise_id_fkey foreign key (exercise_id) references public.exercises(id);
alter table public.session_exercises add constraint session_exercises_workout_session_id_fkey foreign key (session_id) references public.workout_sessions(id) on delete cascade;
alter table public.session_sets add constraint session_sets_session_exercise_id_fkey foreign key (session_exercise_id) references public.session_exercises(id) on delete cascade;
alter table public.trainer_clients add constraint trainer_clients_client_id_fkey foreign key (client_id) references public.profiles(id) on delete cascade;
alter table public.trainer_clients add constraint trainer_clients_trainer_id_fkey foreign key (trainer_id) references public.profiles(id) on delete cascade;
alter table public.workout_sessions add constraint workout_sessions_routine_id_fkey foreign key (routine_id) references public.routines(id) on delete set null;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index idx_plans_created_by on public.plans using btree (created_by);
create index idx_plans_user_id on public.plans using btree (user_id);
create index idx_routine_exercises_exercise_id on public.routine_exercises using btree (exercise_id);
create index idx_routine_exercises_routine_id on public.routine_exercises using btree (routine_id);
create index idx_routines_created_by on public.routines using btree (created_by);
create index idx_routines_plan_id on public.routines using btree (plan_id);
create index idx_routines_user_id on public.routines using btree (user_id);
create index idx_session_exercises_exercise_id on public.session_exercises using btree (exercise_id);
create index idx_session_exercises_session_id on public.session_exercises using btree (session_id);
create index idx_session_sets_session_exercise_id on public.session_sets using btree (session_exercise_id);
create index idx_trainer_clients_active on public.trainer_clients using btree (trainer_id, client_id) where (status = 'active'::text);
create index idx_trainer_clients_client_id on public.trainer_clients using btree (client_id);
create unique index trainer_clients_trainer_client_uniq on public.trainer_clients using btree (trainer_id, client_id) where (client_id is not null);
create index idx_workout_sessions_routine_id on public.workout_sessions using btree (routine_id);
create index idx_workout_sessions_user_id on public.workout_sessions using btree (user_id);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.exercises enable row level security;
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.routine_exercises enable row level security;
alter table public.routines enable row level security;
alter table public.session_exercises enable row level security;
alter table public.session_sets enable row level security;
alter table public.trainer_clients enable row level security;
alter table public.workout_sessions enable row level security;

-- ---------------------------------------------------------------------------
-- Functions: private helpers (SECURITY DEFINER, not exposed through the API)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.updated_at := now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name')
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.handle_user_email_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.profiles
     set email = coalesce(new.email, '')
   where id = new.id;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.confirmed_email_of(p_uid uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select lower(u.email) from auth.users u
   where u.id = p_uid and u.email_confirmed_at is not null;
$function$;

CREATE OR REPLACE FUNCTION private.is_active_trainer_of(p_client uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and tc.status = 'active'
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_active_link(p_trainer uuid, p_client uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = p_trainer
       and tc.client_id = p_client
       and tc.status = 'active'
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_linked_trainer_of(p_client uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and tc.status in ('active', 'archived')
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_linked_with(p_other uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.trainer_clients tc
     where (tc.trainer_id = (select auth.uid()) and tc.client_id = p_other)
        or (tc.client_id = (select auth.uid()) and tc.trainer_id = p_other)
  );
$function$;

CREATE OR REPLACE FUNCTION private.can_trainer_read_session(p_client uuid, p_started_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.trainer_clients tc
     where tc.trainer_id = (select auth.uid())
       and tc.client_id = p_client
       and (
         tc.status = 'active'
         or (tc.status = 'archived' and tc.ended_at is not null and p_started_at < tc.ended_at)
       )
  );
$function$;

CREATE OR REPLACE FUNCTION private.enforce_attribution()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is not null then
      new.created_by := (select auth.uid());
    end if;
  elsif tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    if new.user_id is distinct from old.user_id then
      raise exception 'user_id cannot be changed' using errcode = '42501';
    end if;
    if new.is_template is distinct from old.is_template then
      raise exception 'is_template cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.enforce_routine_plan_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.plan_id is not null and not exists (
    select 1 from public.plans p
     where p.id = new.plan_id
       and p.user_id = new.user_id
       and coalesce(p.created_by, p.user_id) = coalesce(new.created_by, new.user_id)
       and p.is_template = new.is_template
  ) then
    raise exception 'plan must belong to the routine owner and author' using errcode = '42501';
  end if;
  return new;
end;
$function$;

-- ---------------------------------------------------------------------------
-- Functions: public RPCs
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_trainer_invite(p_email text DEFAULT NULL::text)
 RETURNS public.trainer_clients
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_email text := nullif(lower(trim(p_email)), '');
  v_row public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and is_trainer) then
    raise exception 'Trainer Mode is not enabled' using errcode = '42501';
  end if;

  if v_email is not null then
    if length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'Invalid email address' using errcode = '22023';
    end if;
    if v_email = (select lower(email) from public.profiles where id = v_uid) then
      raise exception 'You cannot invite yourself' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.trainer_clients tc
        join public.profiles p on p.id = tc.client_id
       where tc.trainer_id = v_uid and tc.status = 'active' and lower(p.email) = v_email
    ) then
      raise exception 'This athlete is already your client' using errcode = '23505';
    end if;
    -- Idempotent: reuse an existing pending invite for the same email
    select * into v_row from public.trainer_clients
     where trainer_id = v_uid and status = 'pending' and client_id is null and invite_email = v_email
     limit 1;
    if found then
      return v_row;
    end if;
  end if;

  if (select count(*) from public.trainer_clients where trainer_id = v_uid and status = 'pending') >= 100 then
    raise exception 'Too many pending invites' using errcode = '54000';
  end if;

  insert into public.trainer_clients (trainer_id, invite_email)
  values (v_uid, v_email)
  returning * into v_row;
  return v_row;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_trainer_invite_by_code(p_code text)
 RETURNS TABLE(id uuid, trainer_id uuid, trainer_name text, trainer_email text, status text, requires_email boolean, email_matches boolean, is_own_invite boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  return query
    select tc.id, tc.trainer_id, p.full_name, p.email, tc.status,
           tc.invite_email is not null,
           tc.invite_email is not null and tc.invite_email = v_my_email,
           tc.trainer_id = v_uid
      from public.trainer_clients tc
      join public.profiles p on p.id = tc.trainer_id
     where tc.invite_code = upper(trim(p_code))
       and ((tc.status = 'pending' and tc.client_id is null) or tc.client_id = v_uid)
     limit 1;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_pending_trainer_invites()
 RETURNS TABLE(id uuid, trainer_id uuid, trainer_name text, trainer_email text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if v_my_email is null then
    return;
  end if;
  return query
    select tc.id, tc.trainer_id, p.full_name, p.email, tc.created_at
      from public.trainer_clients tc
      join public.profiles p on p.id = tc.trainer_id
     where tc.status = 'pending'
       and tc.client_id is null
       and tc.invite_email = v_my_email
       and tc.trainer_id <> v_uid
     order by tc.created_at desc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.accept_trainer_invite(p_invite_id uuid DEFAULT NULL::uuid, p_code text DEFAULT NULL::text)
 RETURNS public.trainer_clients
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
  v_invite public.trainer_clients;
  v_existing public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if (p_invite_id is null) = (p_code is null) then
    raise exception 'Provide either an invite id or a code' using errcode = '22023';
  end if;

  if p_code is not null then
    select * into v_invite from public.trainer_clients
     where invite_code = upper(trim(p_code)) for update;
  else
    select * into v_invite from public.trainer_clients
     where id = p_invite_id for update;
  end if;

  if not found or v_invite.status <> 'pending' or v_invite.client_id is not null then
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;
  if v_invite.trainer_id = v_uid then
    raise exception 'You cannot accept your own invite' using errcode = '22023';
  end if;
  if v_invite.invite_email is not null then
    if v_my_email is null or v_invite.invite_email <> v_my_email then
      raise exception 'This invite was sent to a different email address' using errcode = '42501';
    end if;
  elsif p_code is null then
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;

  select * into v_existing from public.trainer_clients
   where trainer_id = v_invite.trainer_id and client_id = v_uid
   for update;
  if found then
    update public.trainer_clients set status = 'active', ended_at = null
     where id = v_existing.id
     returning * into v_existing;
    delete from public.trainer_clients where id = v_invite.id;
    return v_existing;
  end if;

  update public.trainer_clients
     set client_id = v_uid, status = 'active', ended_at = null
   where id = v_invite.id
   returning * into v_invite;
  return v_invite;
end;
$function$;

CREATE OR REPLACE FUNCTION public.decline_trainer_invite(p_invite_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_my_email text := private.confirmed_email_of(v_uid);
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  update public.trainer_clients
     set status = 'archived'
   where id = p_invite_id
     and status = 'pending'
     and client_id is null
     and v_my_email is not null
     and invite_email = v_my_email;
  if not found then
    raise exception 'Invite not found or no longer valid' using errcode = 'P0002';
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.archive_trainer_link(p_link_id uuid)
 RETURNS public.trainer_clients
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_row public.trainer_clients;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  update public.trainer_clients
     set status = 'archived', ended_at = now()
   where id = p_link_id
     and (trainer_id = v_uid or client_id = v_uid)
     and status <> 'archived'
  returning * into v_row;
  if not found then
    raise exception 'Link not found' using errcode = 'P0002';
  end if;
  return v_row;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_trainer_client_stats()
 RETURNS TABLE(client_id uuid, last_workout_at timestamp with time zone, workouts_last_7_days integer, plans_count integer)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select tc.client_id,
         (select max(ws.finished_at) from public.workout_sessions ws
           where ws.user_id = tc.client_id and ws.finished_at is not null),
         (select count(*)::int from public.workout_sessions ws
           where ws.user_id = tc.client_id and ws.finished_at >= now() - interval '7 days'),
         (select count(*)::int from public.plans p where p.user_id = tc.client_id)
    from public.trainer_clients tc
   where tc.trainer_id = (select auth.uid())
     and tc.status = 'active'
     and tc.client_id is not null;
$function$;

CREATE OR REPLACE FUNCTION public.clone_routine_to_client(p_routine_id uuid, p_client_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_src public.routines;
  v_new uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_src from public.routines
   where id = p_routine_id and user_id = v_uid and is_template;
  if not found then
    raise exception 'Template not found' using errcode = 'P0002';
  end if;
  if not private.is_active_trainer_of(p_client_id) then
    raise exception 'Not one of your active clients' using errcode = '42501';
  end if;

  insert into public.routines (name, user_id, plan_id, "order")
  values (v_src.name, p_client_id, null, v_src."order")
  returning id into v_new;

  insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max)
  select v_new, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max
    from public.routine_exercises re
   where re.routine_id = v_src.id;

  return v_new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.clone_plan_to_client(p_plan_id uuid, p_client_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_src public.plans;
  v_new_plan uuid;
  v_routine public.routines;
  v_new_routine uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_src from public.plans
   where id = p_plan_id and user_id = v_uid and is_template;
  if not found then
    raise exception 'Template not found' using errcode = 'P0002';
  end if;
  if not private.is_active_trainer_of(p_client_id) then
    raise exception 'Not one of your active clients' using errcode = '42501';
  end if;

  insert into public.plans (name, user_id)
  values (v_src.name, p_client_id)
  returning id into v_new_plan;

  for v_routine in
    select * from public.routines where plan_id = v_src.id and user_id = v_uid order by "order", created_at
  loop
    insert into public.routines (name, user_id, plan_id, "order")
    values (v_routine.name, p_client_id, v_new_plan, v_routine."order")
    returning id into v_new_routine;

    insert into public.routine_exercises (routine_id, exercise_id, "order", order_index, sets, reps_min, reps_max)
    select v_new_routine, re.exercise_id, re."order", re.order_index, re.sets, re.reps_min, re.reps_max
      from public.routine_exercises re
     where re.routine_id = v_routine.id;
  end loop;

  return v_new_plan;
end;
$function$;

-- Auto-enable RLS on new public tables (live has this event trigger)
CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

-- ---------------------------------------------------------------------------
-- Function privileges (match live)
-- ---------------------------------------------------------------------------
revoke all on all functions in schema private from public, anon, authenticated, service_role;
grant execute on function private.is_active_trainer_of(uuid) to authenticated;
grant execute on function private.is_active_link(uuid, uuid) to authenticated;
grant execute on function private.is_linked_trainer_of(uuid) to authenticated;
grant execute on function private.is_linked_with(uuid) to authenticated;
grant execute on function private.can_trainer_read_session(uuid, timestamp with time zone) to authenticated;

revoke all on function public.accept_trainer_invite(uuid, text) from public, anon;
revoke all on function public.archive_trainer_link(uuid) from public, anon;
revoke all on function public.clone_plan_to_client(uuid, uuid) from public, anon;
revoke all on function public.clone_routine_to_client(uuid, uuid) from public, anon;
revoke all on function public.create_trainer_invite(text) from public, anon;
revoke all on function public.decline_trainer_invite(uuid) from public, anon;
revoke all on function public.get_my_pending_trainer_invites() from public, anon;
revoke all on function public.get_trainer_client_stats() from public, anon;
revoke all on function public.get_trainer_invite_by_code(text) from public, anon;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
grant execute on function public.accept_trainer_invite(uuid, text) to authenticated, service_role;
grant execute on function public.archive_trainer_link(uuid) to authenticated, service_role;
grant execute on function public.clone_plan_to_client(uuid, uuid) to authenticated, service_role;
grant execute on function public.clone_routine_to_client(uuid, uuid) to authenticated, service_role;
grant execute on function public.create_trainer_invite(text) to authenticated, service_role;
grant execute on function public.decline_trainer_invite(uuid) to authenticated, service_role;
grant execute on function public.get_my_pending_trainer_invites() to authenticated, service_role;
grant execute on function public.get_trainer_client_stats() to authenticated, service_role;
grant execute on function public.get_trainer_invite_by_code(text) to authenticated, service_role;
grant execute on function public.rls_auto_enable() to service_role;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create trigger plans_enforce_attribution before insert or update on public.plans
  for each row execute function private.enforce_attribution();
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger routines_enforce_attribution before insert or update on public.routines
  for each row execute function private.enforce_attribution();
create trigger routines_enforce_plan_owner before insert or update of plan_id, user_id on public.routines
  for each row execute function private.enforce_routine_plan_owner();
create trigger trainer_clients_set_updated_at before update on public.trainer_clients
  for each row execute function private.set_updated_at();

-- auth.users: profile on signup, email kept in sync
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (((old.email)::text is distinct from (new.email)::text))
  execute function private.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- RLS policies
-- ---------------------------------------------------------------------------
create policy "Exercises are readable by any authenticated user" on public.exercises
  as permissive for select to authenticated
  using (true);

create policy plans_delete on public.plans as permissive for delete to authenticated
  using ((((user_id = ( SELECT auth.uid() AS uid)) AND ((created_by IS NULL) OR (created_by = ( SELECT auth.uid() AS uid)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_linked_trainer_of(user_id))));
create policy plans_insert on public.plans as permissive for insert to authenticated
  with check (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_active_trainer_of(user_id)));
create policy plans_select on public.plans as permissive for select to authenticated
  using (((((created_by IS NULL) OR (created_by = user_id) OR private.is_active_link(created_by, user_id)) AND ((user_id = ( SELECT auth.uid() AS uid)) OR (private.is_active_trainer_of(user_id) AND (NOT is_template)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_linked_trainer_of(user_id))));
create policy plans_update on public.plans as permissive for update to authenticated
  using ((((user_id = ( SELECT auth.uid() AS uid)) AND ((created_by IS NULL) OR (created_by = ( SELECT auth.uid() AS uid)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_active_trainer_of(user_id))))
  with check ((((user_id = ( SELECT auth.uid() AS uid)) AND ((created_by IS NULL) OR (created_by = ( SELECT auth.uid() AS uid)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_active_trainer_of(user_id))));

create policy profiles_select on public.profiles as permissive for select to authenticated
  using (((id = ( SELECT auth.uid() AS uid)) OR private.is_linked_with(id)));
create policy profiles_update_own on public.profiles as permissive for update to authenticated
  using ((id = ( SELECT auth.uid() AS uid)))
  with check ((id = ( SELECT auth.uid() AS uid)));

create policy routine_exercises_delete on public.routine_exercises as permissive for delete to authenticated
  using ((EXISTS ( SELECT 1
   FROM public.routines r
  WHERE ((r.id = routine_exercises.routine_id) AND (((r.user_id = ( SELECT auth.uid() AS uid)) AND ((r.created_by IS NULL) OR (r.created_by = ( SELECT auth.uid() AS uid)))) OR ((r.created_by = ( SELECT auth.uid() AS uid)) AND private.is_active_trainer_of(r.user_id)))))));
create policy routine_exercises_insert on public.routine_exercises as permissive for insert to authenticated
  with check ((EXISTS ( SELECT 1
   FROM public.routines r
  WHERE ((r.id = routine_exercises.routine_id) AND (((r.user_id = ( SELECT auth.uid() AS uid)) AND ((r.created_by IS NULL) OR (r.created_by = ( SELECT auth.uid() AS uid)))) OR ((r.created_by = ( SELECT auth.uid() AS uid)) AND private.is_active_trainer_of(r.user_id)))))));
create policy routine_exercises_select on public.routine_exercises as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM public.routines r
  WHERE (r.id = routine_exercises.routine_id))));
create policy routine_exercises_update on public.routine_exercises as permissive for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM public.routines r
  WHERE ((r.id = routine_exercises.routine_id) AND (((r.user_id = ( SELECT auth.uid() AS uid)) AND ((r.created_by IS NULL) OR (r.created_by = ( SELECT auth.uid() AS uid)))) OR ((r.created_by = ( SELECT auth.uid() AS uid)) AND private.is_active_trainer_of(r.user_id)))))))
  with check ((EXISTS ( SELECT 1
   FROM public.routines r
  WHERE ((r.id = routine_exercises.routine_id) AND (((r.user_id = ( SELECT auth.uid() AS uid)) AND ((r.created_by IS NULL) OR (r.created_by = ( SELECT auth.uid() AS uid)))) OR ((r.created_by = ( SELECT auth.uid() AS uid)) AND private.is_active_trainer_of(r.user_id)))))));

create policy routines_delete on public.routines as permissive for delete to authenticated
  using ((((user_id = ( SELECT auth.uid() AS uid)) AND ((created_by IS NULL) OR (created_by = ( SELECT auth.uid() AS uid)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_linked_trainer_of(user_id))));
create policy routines_insert on public.routines as permissive for insert to authenticated
  with check (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_active_trainer_of(user_id)));
create policy routines_select on public.routines as permissive for select to authenticated
  using (((((created_by IS NULL) OR (created_by = user_id) OR private.is_active_link(created_by, user_id)) AND ((user_id = ( SELECT auth.uid() AS uid)) OR (private.is_active_trainer_of(user_id) AND (NOT is_template)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_linked_trainer_of(user_id))));
create policy routines_update on public.routines as permissive for update to authenticated
  using ((((user_id = ( SELECT auth.uid() AS uid)) AND ((created_by IS NULL) OR (created_by = ( SELECT auth.uid() AS uid)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_active_trainer_of(user_id))))
  with check ((((user_id = ( SELECT auth.uid() AS uid)) AND ((created_by IS NULL) OR (created_by = ( SELECT auth.uid() AS uid)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_active_trainer_of(user_id))));

create policy session_exercises_delete_own on public.session_exercises as permissive for delete to authenticated
  using ((EXISTS ( SELECT 1
   FROM public.workout_sessions ws
  WHERE ((ws.id = session_exercises.session_id) AND (ws.user_id = ( SELECT auth.uid() AS uid))))));
create policy session_exercises_insert_own on public.session_exercises as permissive for insert to authenticated
  with check ((EXISTS ( SELECT 1
   FROM public.workout_sessions ws
  WHERE ((ws.id = session_exercises.session_id) AND (ws.user_id = ( SELECT auth.uid() AS uid))))));
create policy session_exercises_select on public.session_exercises as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM public.workout_sessions ws
  WHERE (ws.id = session_exercises.session_id))));
create policy session_exercises_update_own on public.session_exercises as permissive for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM public.workout_sessions ws
  WHERE ((ws.id = session_exercises.session_id) AND (ws.user_id = ( SELECT auth.uid() AS uid))))))
  with check ((EXISTS ( SELECT 1
   FROM public.workout_sessions ws
  WHERE ((ws.id = session_exercises.session_id) AND (ws.user_id = ( SELECT auth.uid() AS uid))))));

create policy session_sets_delete_own on public.session_sets as permissive for delete to authenticated
  using ((EXISTS ( SELECT 1
   FROM (public.session_exercises se
     JOIN public.workout_sessions ws ON ((ws.id = se.session_id)))
  WHERE ((se.id = session_sets.session_exercise_id) AND (ws.user_id = ( SELECT auth.uid() AS uid))))));
create policy session_sets_insert_own on public.session_sets as permissive for insert to authenticated
  with check ((EXISTS ( SELECT 1
   FROM (public.session_exercises se
     JOIN public.workout_sessions ws ON ((ws.id = se.session_id)))
  WHERE ((se.id = session_sets.session_exercise_id) AND (ws.user_id = ( SELECT auth.uid() AS uid))))));
create policy session_sets_select on public.session_sets as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM public.session_exercises se
  WHERE (se.id = session_sets.session_exercise_id))));
create policy session_sets_update_own on public.session_sets as permissive for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM (public.session_exercises se
     JOIN public.workout_sessions ws ON ((ws.id = se.session_id)))
  WHERE ((se.id = session_sets.session_exercise_id) AND (ws.user_id = ( SELECT auth.uid() AS uid))))))
  with check ((EXISTS ( SELECT 1
   FROM (public.session_exercises se
     JOIN public.workout_sessions ws ON ((ws.id = se.session_id)))
  WHERE ((se.id = session_sets.session_exercise_id) AND (ws.user_id = ( SELECT auth.uid() AS uid))))));

create policy trainer_clients_select on public.trainer_clients as permissive for select to authenticated
  using (((trainer_id = ( SELECT auth.uid() AS uid)) OR (client_id = ( SELECT auth.uid() AS uid))));

create policy workout_sessions_delete_own on public.workout_sessions as permissive for delete to authenticated
  using ((user_id = ( SELECT auth.uid() AS uid)));
create policy workout_sessions_insert_own on public.workout_sessions as permissive for insert to authenticated
  with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy workout_sessions_select on public.workout_sessions as permissive for select to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) OR private.can_trainer_read_session(user_id, started_at)));
create policy workout_sessions_update_own on public.workout_sessions as permissive for update to authenticated
  using ((user_id = ( SELECT auth.uid() AS uid)))
  with check ((user_id = ( SELECT auth.uid() AS uid)));

-- ---------------------------------------------------------------------------
-- Table privileges (match live). Supabase's default privileges grant everything
-- to anon/authenticated/service_role on new public tables; profiles and
-- trainer_clients are narrowed.
-- ---------------------------------------------------------------------------
grant all on all tables in schema public to anon, authenticated, service_role;

-- profiles: read via RLS; users may only update their name and Trainer Mode
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, is_trainer) on public.profiles to authenticated;

-- trainer_clients: read-only for users; writes only through SECURITY DEFINER RPCs (ADR 2)
revoke all on public.trainer_clients from anon, authenticated;
grant select on public.trainer_clients to authenticated;

-- ---------------------------------------------------------------------------
-- Event trigger: auto-enable RLS on new public tables. Needs superuser, which
-- the migration role may not have locally; skip quietly if so.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_event_trigger where evtname = 'ensure_rls') then
    create event trigger ensure_rls on ddl_command_end execute function public.rls_auto_enable();
  end if;
exception when insufficient_privilege then
  raise notice 'ensure_rls event trigger not created (needs superuser); RLS is enabled explicitly in migrations anyway';
end;
$$;
