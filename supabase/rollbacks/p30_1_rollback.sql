-- Rollback for 20261211175525_p30_1_hide_co_coach_plans (emergency use only; normally fix forward).
-- Restores the P18.4 read rule: an active coach also reads co-coaches' items for a shared client.
-- No data changes. Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261211175525';

begin;

drop policy plans_select on public.plans;
create policy plans_select on public.plans as permissive for select to authenticated
  using (((((created_by IS NULL) OR (created_by = user_id) OR private.is_active_link(created_by, user_id)) AND ((user_id = ( SELECT auth.uid() AS uid)) OR (private.is_active_trainer_of(user_id) AND (NOT is_template)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_linked_trainer_of(user_id))));

drop policy routines_select on public.routines;
create policy routines_select on public.routines as permissive for select to authenticated
  using (((((created_by IS NULL) OR (created_by = user_id) OR private.is_active_link(created_by, user_id)) AND ((user_id = ( SELECT auth.uid() AS uid)) OR (private.is_active_trainer_of(user_id) AND (NOT is_template)))) OR ((created_by = ( SELECT auth.uid() AS uid)) AND private.is_linked_trainer_of(user_id))));

commit;
