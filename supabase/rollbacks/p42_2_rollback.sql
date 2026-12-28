-- Rollback for 20261224220241_p42_2_client_charges_payments.sql (P42.2).
-- Drops charges and payments (data is lost) and puts client_fees back as P42.1 left it.
-- Run on live only through a migration, or in an emergency via MCP, then record it.

drop function if exists public.ensure_client_charges(date);
drop table if exists public.client_payments;
drop table if exists public.client_charges;
drop function if exists private.guard_client_payment();
drop trigger if exists client_fees_window on public.client_fees;
drop function if exists private.client_fee_window();

revoke insert, update on table public.client_fees from authenticated;
grant insert, update on table public.client_fees to authenticated;
alter table public.client_fees drop constraint if exists client_fees_charged_through_check;
alter table public.client_fees drop column if exists charged_through;
