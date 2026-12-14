-- Rollback for 20261214153005_p33_4_coach_subscriptions (emergency use only; normally fix forward).
-- Drops the payment records (their rows are lost: export them first if they matter).
-- Roll back the app that calls admin_list_coach_subscriptions / admin_set_coach_subscription first.
-- Afterwards delete the history row:
--   delete from supabase_migrations.schema_migrations where version = '20261214153005';

begin;

drop function public.admin_set_coach_subscription(uuid, text, text, date, text);
drop function public.admin_list_coach_subscriptions();
drop table public.coach_subscriptions;

commit;
