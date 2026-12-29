-- Rollback for 20261229163947_p42_5_client_claims.sql (P42.5).
-- Drops claims (pending "I paid" claims are lost; confirmed ones are payments and stay) and puts
-- ensure_client_charges back as P42.2 defined it (the same behaviour, inline).
-- Run on live only through a migration, or in an emergency via MCP, then record it.

drop function if exists public.my_open_charges(date);
drop function if exists public.decide_payment_claim(uuid, boolean);
drop function if exists public.claim_payment(uuid, numeric, date, text);
drop trigger if exists client_payments_settle_claims on public.client_payments;
drop function if exists private.settle_payment_claims();
drop table if exists public.client_payment_claims;
drop function if exists private.charge_left(uuid);
-- Then re-run the "create function public.ensure_client_charges" block of
-- 20261224220241_p42_2_client_charges_payments.sql as "create or replace", and only after that:
-- drop function if exists private.ensure_charges(uuid, date, uuid);
