-- P42.4: extra charges. The coach adds a one-off charge to a current client (description, amount,
-- due date). It's paid, partly paid or overdue like a month, and can be removed while unpaid (the
-- payments foreign key already refuses removing one with payments). The app never sends
-- trainer_id: it defaults to the signed-in coach. Monthly charges stay created only by
-- ensure_client_charges().

alter table public.client_charges alter column trainer_id set default auth.uid();

grant insert (client_id, kind, description, amount, due_date) on table public.client_charges to authenticated;

create policy client_charges_insert_extra on public.client_charges
  for insert to authenticated
  with check (
    trainer_id = (select auth.uid())
    and kind = 'extra'
    and private.is_active_trainer_of(client_id)
  );
