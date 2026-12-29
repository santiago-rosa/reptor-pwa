# Epic 42 — Client Payments (coaches)

MVP 4 (Reptor 2.0) · Status: **In Progress** (6/7), agreed 2026-12-24 · [Roadmap](../roadmap.md)

## Epic Goal
A coach knows, at a glance, which clients have paid, which are due and which are overdue, and how much they earn each month. The client sees what they owe and how to pay, and tells the coach "I paid". Personal coaches only: gym payments get their own epic later.

## Decisions (2026-12-24)
- **Reptor never moves money.** The client pays by transfer to the coach's alias / CBU / CVU (free for both, any bank), cash or anything else, and the coach records or confirms it. Mercado Pago payment links and checkout were ruled out for now: no official link pre-fills a transfer, and links or checkout charge the coach a fee on every payment (1.49%–6.29% + VAT by payout delay in Mercado Pago's table). An optional "your own Mercado Pago link" field, or a real integration, can come later.
- **Monthly fees only in v1.** The coach sets defaults once (fee, due day, grace days) and can change the fee or due day per client. Other frequencies come later if a coach asks.
- **Partial payments, kept simple:** a payment always belongs to one charge (a month or an extra charge), and a charge is paid when its payments add up to its amount. There is no credit balance and no payment spread across charges.
- **Extra charges:** the coach can add a one-off charge to a client (pro-rated first month, an extra session, anything) with a description, amount and due date.
- **Free during the beta**, with nothing locked behind a plan.

## Rules
- **Privacy:** a coach sees only their own fees, charges and payments. The client sees their own charges and their coach's payment details, never the coach's notes. Other coaches of the same client see nothing, and neither does the admin (no amounts in admin mode). RLS enforces it, with pgTAP proving each side; the privacy policy gains a line saying coaches can record what their clients pay them.
- **Several coaches per client:** each coach bills separately; the client sees one card per coach.
- **Status is computed, never stored** (as in ADR 45), from plain data and the viewer's local date:
  - per charge: **Paid**, **Partly paid**, **Waiting for confirmation** (the client said "I paid"), **Due** (from 7 days before the due date until the grace days end), **Overdue** (after the grace days), **Upcoming**;
  - per client: their most urgent open charge, or **No fee** / **Paused**.
- **A fee change applies to charges not created yet.** Existing charges keep their amount; payments keep the amount actually paid.
- **When a client leaves** (unlinked or archived), no new charges are created; their history stays, so past income stays right.
- **One currency per coach** (ARS by default), formatted with `Intl.NumberFormat` in the app's language.
- Coach and client actions here need a connection (clear error offline); they are not part of the workout offline queue.
- Every string in English and Spanish; errors users can cause are `AppError`s.

## Suggested data model (finalised in P42.1 / P42.2, with an ADR)
- `coach_payment_settings` (one row per coach): currency, payment details (alias / CBU / CVU, holder name, free-text instructions), default monthly fee, due day (1–28, so every month has it), grace days.
- `client_fees` (one row per coach–client link): fee override (null = the coach's default), due-day override, start month, paused.
- `client_charges`: coach, client, kind (`monthly` with its month, unique per coach–client–month; or `extra` with a description), amount, due date.
- `client_payments`: charge, amount, paid on, method (transfer / cash / Mercado Pago / other), coach note, and `confirmed_at` (null while it's a client's "I paid" claim).
- **Monthly charges are stored**, so each keeps the fee of its month. They're created by an idempotent function up to the current month (plus next month once it's within 7 days), called when the coach or the client opens payments; a daily `pg_cron` run is the backup. P42.2 confirms the approach.

## Stories
- [x] **P42.1 — Payment settings and client fees** (2026-12-24)
  - Coach: a **Payments** page in Trainer Mode with a Settings section (currency, payment details, default fee, due day, grace days). Client page: a **Payments** tab to set the client's fee (default or custom amount, due day, start month) or pause it.
  - **Acceptance criteria:**
    - [x] A coach saves their settings and a fee for any active client; the values survive a reload.
    - [x] Only the coach reads or writes their settings and fees (pgTAP: the client, another coach, a stranger get nothing).
    - [x] A client with no fee shows **No fee** wherever status appears.
  - **Notes:** migration `20261224214057_p42_1_client_payment_settings` adds `coach_payment_settings` (one row per coach) and `client_fees` (PK coach + client), with `trainer_id` defaulting to `auth.uid()` so the app never sends it, and RLS on both: own rows only, fees written only for a current client (`private.is_active_trainer_of`, which also needs Trainer Mode), still readable and removable after the client leaves (ADR 58). App: `ClientPayments` entity (`feeState` resolves the coach's defaults: no fee / paused / active), `IPaymentRepository` + `SupabasePaymentRepository` (upserts), `GetPaymentSettings` / `SavePaymentSettings` / `GetClientFees` / `SetClientFee` / `RemoveClientFee` (codes `feeAmountInvalid`, `dueDayInvalid`, `graceDaysInvalid`, `paymentAliasTooLong`, `paymentHolderTooLong`), `paymentStore` (cleared on sign-out). UI: **Payments** in the trainer sidebar and bottom nav (`/trainer/payments`: settings form + current clients with their fee and a link to change it) and a **Payments** tab on the client page (fee form; read-only with Remove for a client who left). Money is shown with `formatMoney` (no cents for whole amounts) and currency names with `Intl.DisplayNames`. "No fee" shows on the Payments page and the client tab; the roster badge comes with P42.2. Tests: pgTAP `34_client_payments` (42 checks), integration `clientPayments.int.test.ts`, unit tests for the entity, use cases, repository, store and both screens. Rollback `supabase/rollbacks/p42_1_rollback.sql`.
- [x] **P42.2 — Monthly charges, recording payments and status** (2026-12-24)
  - Monthly charges appear for every client with a fee. The coach records a payment from the client's Payments tab: amount (defaults to what's left on the charge, can be less), date, method, note. Edit and delete a payment. The roster shows each client's status badge.
  - **Acceptance criteria:**
    - [x] Each active, unpaused fee gets exactly one charge per month from its start month, at that month's fee and due day, however often the function runs (pgTAP + integration).
    - [x] A payment smaller than the charge leaves it **Partly paid** with the amount left; further payments complete it. A payment can't exceed what's left.
    - [x] Status follows the rules above, unit-tested around the due date and grace days, month ends and time zones.
    - [x] The client's Payments tab lists charges newest first with their payments; the roster shows the status badge.
  - **Notes:** migration `20261224220241_p42_2_client_charges_payments` adds `client_charges` (monthly now, `extra` ready for P42.4; unique per coach, client and month) and `client_payments` (one charge each; `confirmed_at` set by the database, ready for P42.5), both private to the coach under RLS. Charges are created only by `ensure_client_charges(p_today)` (SECURITY DEFINER, idempotent): from the start month up to the coach's local month, plus next month once it's due within 7 days; current clients with an active, unpaused fee and a known amount only. `client_fees.charged_through` remembers the last month dealt with, so a removed charge stays removed and months that pass while a fee is paused, or after the client left, aren't charged; resuming charges from the current month; an earlier start month backfills, a later one removes the unpaid monthly charges before it (ADR 59). A trigger fills the payment's coach and client from its charge and refuses a total over the charge (`paymentTooLarge`); a charge with payments can't be removed (`chargeHasPayments`). `client_fees` writes are now column grants (the app can't set `charged_through`). App: `chargeStanding` / `clientStanding` (status computed from the viewer's local date, never stored; due from 7 days before the due date through the grace days), `LoadClientCharges` (creates missing charges first, still loads if that fails), `RecordClientPayment` / `UpdateClientPayment` / `DeleteClientPayment` / `DeleteClientCharge`; `paymentStore` holds charges and payments and reloads them after a fee is saved. UI: the client's Payments tab lists charges newest first (state, partly paid and what's left, payments with edit and remove, Record payment prefilled with what's left, Remove charge when unpaid); the roster cards and the Payments page show each client's standing (Overdue · amount, Due · amount, Paid up, No fee, Fee paused). Tests: pgTAP `35_client_charges` (55 checks), integration flows in `clientPayments.int.test.ts`, unit tests for the status rules, use cases, store and screens. Rollback `supabase/rollbacks/p42_2_rollback.sql`.
- [x] **P42.3 — The Payments page: who's overdue, due and paid** (2026-12-28)
  - `/trainer/payments`: clients grouped as Overdue, Waiting for confirmation, Due, Paid, No fee, sorted by urgency (most overdue first), with the amount owed and actions on each row (record payment, open client).
  - **Acceptance criteria:**
    - [x] Every active client with a fee appears in exactly one group; the totals per group match the rows.
    - [x] Recording a payment from the page moves the client to the right group without a reload.
    - [x] Works on the desktop sidebar and on a phone.
  - **Notes:** app only, no migration. `paymentGroups` (in `utils/clientPayments.ts`, from plain data) puts each client in one group: **Overdue**, **Due**, **Paid up**, **No fee** (a paused fee joins No fee). Overdue and Due are sorted by the oldest due date owed, then the amount; each group shows its client count and what it owes. A client who left is listed (tagged **Left**) only while they still owe, so an unpaid debt doesn't disappear; a client linked twice is listed once, as current. Each owing row shows the amount and when it was due, with **Record payment**: it pays the client's oldest open charge (`oldestOpenCharge`), prefilled with what's left, using the same form as the client tab. Other rows link to the client's Payments tab (**Set fee** when there's none). The groups sit beside the payment settings on desktop and above them on a phone; empty groups are hidden. **Waiting for confirmation** came with P42.5. Tests: unit tests for the grouping and the oldest open charge, and screen tests for the groups, totals and recording from the page.
- [x] **P42.4 — Extra charges** (2026-12-28)
  - From the client's Payments tab: add a one-off charge (description, amount, due date). It's paid, partly paid or overdue like a month. An unpaid extra charge can be deleted.
  - **Acceptance criteria:**
    - [x] An extra charge shows in the client's list, the Payments page and the totals like a monthly one.
    - [x] A charge with payments can't be deleted (delete the payments first).
  - **Notes:** migration `20261228204940_p42_4_extra_charges`: `client_charges.trainer_id` now defaults to `auth.uid()`, the app may insert `client_id, kind, description, amount, due_date` (column grant), and the policy `client_charges_insert_extra` allows only `kind = 'extra'` for a current client (`private.is_active_trainer_of`, Trainer Mode required); monthly charges still come only from `ensure_client_charges`. Payments, the overpayment guard, and the foreign key that blocks removing a paid charge already covered extras. App: `ExtraChargeInput`, `AddExtraCharge` (codes `chargeDescriptionRequired`, `chargeDescriptionTooLong`, `chargeDueDateRequired`; the amount reuses `paymentAmountInvalid`), `addExtraCharge` in the repository and store. UI: **Add extra charge** on the client's Payments tab (description, amount, due date defaulting to today; hidden for a client who left); an extra charge is listed with an **Extra** tag and is paid, partly paid, overdue and removed like a month. A client with no fee who owes an extra charge shows as Overdue or Due on the Payments page and the roster. Tests: pgTAP `36_extra_charges` (20 checks), integration flows in `clientPayments.int.test.ts`, unit tests for the use case, repository, store and screens. Rollback `supabase/rollbacks/p42_4_rollback.sql`.
- [x] **P42.5 — The client's "Pay now" and "I paid"** (2026-12-29)
  - The client's home shows a card per coach with an open or upcoming charge: amount, due date, status. **Pay now** opens a sheet with the coach's payment details and the amount, each with a copy button. **I paid** records a claim (amount, date, optional note): the coach sees **Waiting for confirmation** and confirms it (it becomes a payment) or rejects it.
  - **Acceptance criteria:**
    - [x] The client sees only their own charges and their coaches' payment details (pgTAP).
    - [x] A client can create a claim on their own open charge only, and can't confirm it or change a confirmed payment (pgTAP).
    - [x] Confirming moves the charge to Paid or Partly paid; rejecting puts it back as it was, and the client sees it.
    - [x] A client with no fees sees no card.
  - **Notes:** migration `20261229163947_p42_5_client_claims`. Charge creation moved into `private.ensure_charges(coach, today, client)` (`ensure_client_charges` keeps its signature and behaviour), so the client's view creates their own missing charges even if the coach hasn't opened payments. Claims live in their own table, `client_payment_claims` (one per charge, `pending` or `rejected`), not as unconfirmed rows in `client_payments`, so an app that doesn't know them (a cached PWA) never counts a claim as money received (ADR 60). Clients reach their charges only through `my_open_charges(p_today)` (SECURITY DEFINER): their open and upcoming charges, what's paid, their claim, and the coach's payment details, never the coach's payment notes; the tables stay private to the coach. `claim_payment` (own open charge, at most what's left, not in the future; a new claim replaces the last), `decide_payment_claim` (the coach: confirm → a `transfer` payment with the client's note, the overpayment guard applies; reject → `rejected`, the client sees it), the client may delete (withdraw) their claim, and a payment that settles a charge clears its claim. App: `ClientPaymentClaim`, a `waiting` charge state and client standing (an overdue charge without a claim still wins), `myChargeStanding` (the client's view uses the coach's rules), `LoadMyCharges` / `ClaimPayment` / `WithdrawPaymentClaim` / `DecidePaymentClaim`, `myPaymentsStore` (cleared on sign-out). UI: on the routines page (the athlete's home) a card per coach with what's owed or what's next, each charge's state, **I paid** (amount defaults to what's left, date, note), a pending claim with **Undo**, a rejected claim's notice; **Pay now** shows the alias, holder and amount with copy buttons, and the coach's instructions (or "ask them how to pay"). Coach: **Waiting for confirmation** on the Payments page (the P42.3 group) and the roster, with the claim and **Confirm** / **Not received** on the page and the client's charge. The privacy policy gained the payments lines (updated 2026-12-29). Tests: pgTAP `37_payment_claims` (37 checks), integration flows in `clientPayments.int.test.ts`, unit tests for the rules, use cases, repository, both stores and screens. Rollback `supabase/rollbacks/p42_5_rollback.sql`.
- [x] **P42.6 — Income and statistics** (2026-12-29)
  - On the Payments page:
    - collected this month (by payment date) vs expected (charges due this month);
    - total owed by overdue clients;
    - expected monthly income from active fees;
    - paying clients and average fee;
    - income per month for the last 6–12 months (chart);
    - new and lost paying clients per month;
    - on-time rate.
  - **Acceptance criteria:**
    - [x] Each figure comes from a pure function over plain charges and payments (unit-tested), so a gym version can reuse it later.
    - [x] Figures match a hand-checked fixture (partial payments, extras, a client who left, a paused fee).
    - [x] Readable in dark and light mode.
  - **Notes:** app only, no migration. `paymentStats` (`domain/entities/PaymentStats.ts`) is built from small pure functions over plain fees, charges and payments. What each figure means: **collected** is by payment date, whatever month it was for, next to what's **due this month** (monthly and extra charges); **owed by overdue clients** equals the Overdue group's total; **expected per month** and the average count only active fees of current clients that have started, because a fee row outlives the link; a client is **new** in the month of their first monthly charge and **lost** in the month after their last one (a paused fee isn't lost, someone who comes back isn't new again, extra charges don't count); **on time** is the share of settled charges fully paid within the coach's current grace days (a charge waiting for confirmation is left out). Months go back as far as there's data, 6 to 12. UI: four tiles on top of the Payments page, and under the client groups a bar chart of income with a table of the same months (income, new, lost); hidden until there's a fee or a charge, and until the client list has loaded. Chart colors come from the theme tokens; the bar blue was checked for contrast on both surfaces. Charges and payments are now read page by page: the API returns at most 1000 rows per request, which would have made a busy coach's figures wrong without any error. Tests: hand-checked fixture in `PaymentStats.test.ts`, repository paging, and screen tests.
- [ ] **P42.7 — WhatsApp reminder**
  - A "Remind" action on overdue and due clients opens WhatsApp with a ready message in the client's language: amount, due date and the coach's payment details.
  - **Acceptance criteria:**
    - [ ] The message is built by a pure function (unit-tested in English and Spanish) and opened with a `wa.me` link; with no phone number, WhatsApp opens to choose the contact.

## Later (not in this epic)
- CSV export of payments (accountant, taxes).
- An optional Mercado Pago link field, or a real Mercado Pago integration (coach connects their account; webhooks mark payments paid).
- Weekly, two-weekly or quarterly fees.
- Gym payments: a separate epic for training centers (Epic 36), opened when needed.
