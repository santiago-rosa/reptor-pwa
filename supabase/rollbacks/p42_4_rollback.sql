-- Rollback for 20261228204940_p42_4_extra_charges.sql (P42.4).
-- Stops new extra charges; the ones already added stay (drop them by hand if needed).
-- Run on live only through a migration, or in an emergency via MCP, then record it.

drop policy if exists client_charges_insert_extra on public.client_charges;
revoke insert on table public.client_charges from authenticated;
alter table public.client_charges alter column trainer_id drop default;
