-- Rollback for P18.1 (NOT applied automatically). Removes the routine/plan same-owner guard.
begin;
drop trigger if exists routines_enforce_plan_owner on public.routines;
drop function if exists private.enforce_routine_plan_owner();
commit;
