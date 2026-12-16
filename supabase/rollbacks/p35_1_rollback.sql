-- Rollback for 20261216202518_p35_1_coach_access_requests (emergency use only; normally fix forward).
-- Drops the coach access requests (pending ones are lost) and gives every account back the right
-- to switch on its own Trainer Mode. Coaches approved meanwhile keep Trainer Mode.
-- Roll back the app that calls request_coach_access / my_coach_access / admin_*_coach_request first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261216202518';

begin;

drop function public.admin_decide_coach_request(uuid, boolean);
drop function public.admin_list_coach_requests();
drop function public.request_coach_access();
drop function public.my_coach_access();
drop table public.coach_access_requests;
grant update (is_trainer) on public.profiles to authenticated;

commit;
