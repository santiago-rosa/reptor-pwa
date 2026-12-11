-- P30.1: a coach no longer reads plans and routines another coach wrote for a shared client.
-- Read rule for plans and routines, three access patterns:
--   1. the owner (the client) reads their live items: self-made, legacy, or by a current coach;
--   2. an active coach reads the client's self-made (and legacy) items, never templates;
--   3. the author reads their own items for a client they are or were linked to.
-- Before this change, pattern 2 also covered items by any other active coach of the client.
-- routine_exercises reads through routines (its policy is an EXISTS on routines), so it narrows too.
-- Narrowing only returns fewer rows, so apps already in production keep working.

drop policy plans_select on public.plans;
create policy plans_select on public.plans as permissive for select to authenticated
  using (
    ((user_id = (select auth.uid()))
      and ((created_by is null) or (created_by = user_id) or private.is_active_link(created_by, user_id)))
    or (private.is_active_trainer_of(user_id) and (not is_template)
      and ((created_by is null) or (created_by = user_id)))
    or ((created_by = (select auth.uid())) and private.is_linked_trainer_of(user_id))
  );

drop policy routines_select on public.routines;
create policy routines_select on public.routines as permissive for select to authenticated
  using (
    ((user_id = (select auth.uid()))
      and ((created_by is null) or (created_by = user_id) or private.is_active_link(created_by, user_id)))
    or (private.is_active_trainer_of(user_id) and (not is_template)
      and ((created_by is null) or (created_by = user_id)))
    or ((created_by = (select auth.uid())) and private.is_linked_trainer_of(user_id))
  );
