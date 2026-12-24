-- Rollback for 20261224214057_p42_1_client_payment_settings.sql (P42.1).
-- Drops the coaches' payment settings and client fees (data is lost).
-- Run on live only through a migration, or in an emergency via MCP, then record it.

drop table if exists public.client_fees;
drop table if exists public.coach_payment_settings;
