# Epic 39 — Admin Org Chart

MVP 4 (Reptor 2.0) · Status: **Done** (4/4), 2026-12-23 (reopened the same day for P39.4) · [Roadmap](../../roadmap.md)

## Epic Goal
In admin mode, the owner sees every link in Reptor at once (gyms with their owner, coaches and members, personal coaches with their clients, and athletes with no coach) and can cut any of those links from the same screen, after a confirmation that names both sides. Today the admin pages show coaches, one coach's clients and the gyms separately, and the admin can't unlink anyone. Fixing a wrong link (a client who joined the wrong coach, a coach who left a gym) means asking the people involved.

## Decisions (agreed 2026-12-23)
- **Expandable tree, not a diagram.** Three sections: **Gyms** (gym → owner, coaches, members), **Personal coaches** (coach → clients and pending invites), and **Athletes with no coach**. It works on a phone and on desktop and has a search box. A visual pan-and-zoom diagram isn't planned; it gets crowded fast and is hard to use on a phone.
- **People appear wherever they belong.** A coach in a gym who also has personal clients shows in both sections, and a client with two coaches shows under each. A badge says where else they are ("also coaches at Iron Gym", "2 coaches").
- **Unlinking from the chart works exactly like the people's own unlink.** Nothing is deleted. A coach keeps read-only access to a client's workouts from before the unlink date (ADR 15), a gym's staff keep the same for a removed member (ADR 52), and re-linking later brings the full history back. The admin doesn't get a stricter "cut history too" option.
- **Every link type can be cut:** coach ↔ client, gym ↔ coach, gym ↔ member, and pending coach → client invites (cancelled). **A gym's owner can't be unlinked**, because a gym can't be left without an owner. The owner's row offers the existing **Change owner** flow instead (P36.1; the previous owner stays as a coach).
- **Confirmation dialog that names both sides** and says what happens, for example "Unlink Ana from coach Juan? Juan keeps read-only access to her workouts before today." Cancel and a red Unlink button, with no type-to-confirm step.
- **Every admin unlink is recorded** in `admin_actions`, and gym unlinks also go into that gym's `organization_actions`, so the gym owner's action log (P36.7a) shows "removed by Reptor".
- **No notifications** (there are none in the app yet). The people involved just find the link gone, as when the other side ends it.

## Rules
- Admin-only in the database: every new RPC starts with `private.is_admin()` and returns `42501` to anyone else, proven by pgTAP (ADR 50 pattern). `RequireAdmin` only gates the UI.
- Metadata only, as in Epic 33: names, emails, roles, dates, counts and badges. No workout contents.
- Expand-only migrations: new admin RPCs and wider action checks. The existing user-side RPCs (`archive_trainer_link`, `remove_organization_member`) keep their signatures and behaviour; the admin versions apply the same state changes.
- Each admin RPC, the chart data RPC included, comes with pgTAP checks and an integration flow (CLAUDE.md).

## Definition of Done
- Every story's acceptance criteria are checked below.
- A non-admin gets nothing from any new RPC, through the UI or the API (pgTAP).
- After an admin unlink, every affected person sees the same thing as when they unlink themselves, proven in an integration flow for each link type.

## Stories
- [x] **P39.1 — Org chart data:** one admin RPC returning every link in the tree
- [x] **P39.2 — Org chart page:** the expandable tree in admin mode, read-only
- [x] **P39.3 — Unlink from the chart:** cut any link, with confirmation
- [x] **P39.4 — Revoke and restore access from the chart:** Trainer Mode and app access (block), for any account, with confirmation

---

### P39.1 — Org chart data
**Scope:** `admin_list_link_tree()`, a SECURITY DEFINER RPC that returns one row per link, flat, for the app to build the tree:
- `kind`: `gym_owner`, `gym_coach`, `gym_member`, `coach_client`, `pending_invite`.
- The two sides: gym or coach (id, name or email) and the person (id, name, email). A pending invite has no account yet: it shows the invited email, or "invite link" for a link-only invite (no email).
- The link's id (`trainer_clients.id`, or gym + user for gym rows) and a date: `joined_at` for gym rows, and `created_at` for coach ↔ client rows and invites (`trainer_clients` doesn't record when an invite was accepted, so the chart says "invited on", not "linked since").
- Flags for badges: the person's Trainer Mode is revoked, the account is blocked.

Athletes with no active link (no coach, no gym) come from the same RPC as `kind = 'unlinked'` rows, so one call fills the whole page. Ended links (archived, left) aren't returned. A "show ended links" view can come later.
#### Acceptance Criteria
- [x] Only the admin can call it (`42501` for a coach, an athlete and anon), proven by pgTAP.
- [x] It returns every active gym membership, active coach ↔ client link and pending invite, and every account with no active link. It never returns archived links, left memberships or other users' workout data.
- [x] A person in several places (gym coach + personal coach, a client with two coaches) has one row per link.
- [x] An integration flow builds a small world (a gym, two coaches, shared and unlinked clients, a pending invite) and checks the rows through the app's use case.

**Implementation notes (2026-12-23):**
- Migration `20261223134617_p39_1_admin_link_tree.sql`, rollback `supabase/rollbacks/p39_1_rollback.sql` (proven locally: rollback, then re-apply). One SECURITY DEFINER RPC, `admin_list_link_tree()`, returns flat rows: `kind`, `link_id`, gym (`org_id`, `org_name`), coach (`coach_id`, email, name), person (`person_id`, email, name), `invite_email`, `linked_on`, and the badges `person_is_trainer`, `person_trainer_revoked`, `person_blocked` (`auth.users.banned_until` in the future).
- **Two row kinds added to the plan**, so empty branches still draw: `gym` (one per gym, so a gym with no owner yet shows) and `coach` (one per account with Trainer Mode or with active or pending links as coach, so a coach with no clients shows). The full set: `gym`, `gym_owner`, `gym_coach`, `gym_member`, `coach`, `coach_client`, `pending_invite`, `unlinked`.
- **"Athletes with no coach"** (`unlinked`) means accounts with no Trainer Mode, no active or pending link on either side, and no active gym membership. Admins are left out. A revoked coach with no links lands here, flagged.
- App: `LinkTreeRow` (`domain/entities/LinkTree.ts`), `IAdminRepository.listLinkTree`, use case `ListLinkTree`, mapping in `SupabaseAdminRepository` (an unknown kind is an error, not a wrong drawing). The store and page come in P39.2.
- Tests: pgTAP `31_admin_link_tree_test.sql` (29 checks: access, every kind, two coaches, invites with and without email, ended links and left members excluded, badges, no workout columns, the tree following changes), `adminLinkTree.int.test.ts` (a real gym, shared client, ended link and invites through the use cases), `SupabaseAdminRepository.test.ts` (mapping).

### P39.2 — Org chart page
**Scope:** `/admin/org-chart` in `AdminLayout`, plus an "Org chart" link in the admin nav.
- **Three sections:** Gyms (each gym expands to its owner, coaches and members), Personal coaches (each coach expands to clients, then pending invites), Athletes with no coach. Each node shows name (or email), role, its date ("joined" for gyms, "invited on" for coach links) and a count when collapsed ("12 members", "4 clients").
- **Badges:** where else a person is ("also coaches at Iron Gym", "2 coaches"), Trainer Mode off, blocked.
- **Search** by name or email: matching people stay visible with their parents expanded, everything else is hidden.
- A coach's name links to their existing coach detail page (P33.3), and a gym's to the Gyms page.
- Sections start collapsed beyond a first level, so the page stays readable with hundreds of people. English and Spanish, and light and dark themes.
- Pure data-shaping in a util (`buildLinkTree(rows)`), unit-tested apart from the page (CLAUDE.md: utils take plain inputs).
#### Acceptance Criteria
- [x] The admin sees every gym, its owner, coaches and members; every personal coach with clients and pending invites; and every athlete with no coach.
- [x] Someone in several places appears in each, with a badge naming the others.
- [x] Search finds a person by name or email and shows them in context. Clearing it restores the tree.
- [x] An empty section says so ("No gyms yet"). A failed load shows an error with Retry.
- [x] Unit tests cover `buildLinkTree` (shared people, unlinked athletes, empty world) and the page (sections, badges, search, Spanish).

**Implementation notes (2026-12-23):**
- `/admin/org-chart` (`AdminOrgChartPage`) and an "Org chart" link in the admin nav. Each gym and coach is a branch with an expand button (`aria-expanded`, named after the gym or coach) and a count summary ("1 coach · 3 members", "4 clients · 1 pending invite"). Branches start collapsed. "Expand all" and "Collapse all" sit by the search. Athletes with no coach are one collapsible branch.
- Rows show the name (email underneath, or the email alone), a role chip (Owner, Coach, Member, Client, Athlete, Invite), the date ("Joined" for gyms, "Invited" for coach links, "Signed up" for athletes with no coach) and badges: Trainer Mode off, Blocked, and where else the person is ("coaches at Iron Gym", "coaches 3 clients", "client of Gus", "member of …", "owns …"). A coach's name opens their coach page (P33.3), a gym's name the Gyms page.
- **Search** (accent-insensitive, name or email): a matching gym or coach keeps their whole branch, otherwise only matching people stay, and every branch with a match opens. Sections with no match hide, and "Nobody matches your search" shows when nothing does.
- `utils/linkTree.ts`: `buildLinkTree(rows)` (three sorted sections plus every person's places; a coach seen only through a link still gets a branch), `otherPlaces(tree, person, here)` for the badges, `filterLinkTree(tree, query)`. `adminStore.fetchLinkTree` / `linkTree` / `linkTreeLoading` / `linkTreeError` (admin state is never persisted). Strings in `messages/orgChart.ts`.
- Tests: `linkTree.test.ts` (10), `AdminOrgChartPage.test.tsx` (10: sections and counts, gym and coach branches, badges, expand and collapse all, search, empty sections, error with Retry, spinner, Spanish) and an `adminStore` test.

### P39.3 — Unlink from the chart
**Scope:** every link row gets an **Unlink** action (**Cancel invite** for a pending invite). It opens a confirmation dialog that names both sides and says what happens; Cancel and a red confirm button. Admin RPCs with the same effect as the user-side ones:
- `admin_end_trainer_link(link_id)`: archives a coach ↔ client link like `archive_trainer_link` (sets `ended_at`, so the coach keeps read-only history before it).
- `admin_remove_organization_member(org, user)`: like `remove_organization_member` (`status = 'left'`, `left_at`). Refuses the owner (`P0002`, "change the owner instead").
- `admin_cancel_trainer_invite(invite_id)`: cancels a pending invite (email or link-only) as the coach does today with `archive_trainer_link` on a pending row, so the link stops working. Refuses an invite that was already accepted (`P0002`, "unlink instead").
- Each records an `admin_actions` row (new actions `end_trainer_link`, `remove_from_gym`, `cancel_trainer_invite`). The gym one also records `remove` in `organization_actions`, with the admin as actor.

The owner's row has no Unlink. It offers **Change owner**, which opens the existing owner form (P36.1).

**Dialog wording** (English shown; Spanish alongside):
- Coach ↔ client: "Unlink Ana from coach Juan? Juan loses access to Ana's new workouts and keeps read-only access to the ones before today. Re-linking later restores everything."
- Gym ↔ coach: "Remove Juan from Iron Gym? Juan stops seeing the gym's members and plans. Their personal clients and Trainer Mode stay."
- Gym ↔ member: "Remove Ana from Iron Gym? The gym's coaches keep read-only access to her gym workouts before today."
- Pending invite: "Cancel Juan's invite to ana@mail.com? The link stops working." ("Cancel Juan's invite link?" for a link-only invite)
#### Acceptance Criteria
- [x] Only the admin can call the three RPCs (`42501` otherwise), proven by pgTAP. A missing or already-ended link is `P0002`, and the gym owner can't be removed.
- [x] After each kind of unlink, the people involved see exactly what they'd see after their own unlink: the coach's roster, the client's coaches, history access before the date, the gym's member list. Proven in an integration flow per link type.
- [x] Nothing happens without confirming. Cancel and Escape close the dialog with no change, and the dialog names both sides and the consequence.
- [x] After confirming, the row leaves the tree without a reload. An error stays in the dialog and nothing changes.
- [x] Each unlink is recorded in `admin_actions` (and the gym's action log shows the removal).

**Implementation notes (2026-12-23):**
- Migration `20261223140739_p39_3_admin_unlink.sql`, rollback `supabase/rollbacks/p39_3_rollback.sql` (proven locally: rollback, then re-apply). `admin_end_trainer_link(link)` archives an active link with `ended_at` (as `archive_trainer_link`). `admin_remove_organization_member(org, user)` sets `left` / `left_at` (as `remove_organization_member`) and refuses the owner ("change the owner instead"). `admin_cancel_trainer_invite(invite)` archives a pending invite and refuses an accepted one ("no longer pending"). `admin_actions` gains `end_trainer_link` (target: the link), `remove_from_gym` (the person) and `cancel_trainer_invite` (the invite). A gym removal also writes `remove` to the gym's log with `detail = 'reptor'`, and the owner's activity log shows "Reptor removed Max" (the admin isn't in the gym, so their name wouldn't show).
- App: `UnlinkTarget` (`coach_client` / `gym` / `invite`) and one use case, `UnlinkFromOrgChart`, over three repository methods. `adminStore.unlink` drops the row at once after success, then reloads the chart, since the person may now belong under "Athletes with no coach". UI: Unlink (clients), Remove (gym coaches and members), Cancel invite (invites), and Change owner (a link to the Gyms page) on owners. Athletes with no coach have no action. `ConfirmDialog` (a new reusable `alertdialog`): title and body naming both sides, focus on "Go back", Escape or a tap outside closes, a red confirm button, and an error stays inside.
- Tests: pgTAP `32_admin_unlink_test.sql` (34 checks, including the coach reading only the workouts from before an admin unlink), `adminUnlink.int.test.ts` (one flow per link type through the app's use cases: rosters, history, gym people, Trainer Mode kept, the log, a cancelled invite that no longer works), 8 page tests (each dialog's wording, Go back / Escape / outside, owner, error, Spanish), store tests, and the gym log's "Reptor removed Max".

---

### P39.4 — Revoke and restore access from the chart
**Added 2026-12-23.** When the admin sees someone misbehaving in the chart (a coach doing wrong things, a spam account), they can take access away from the same screen instead of opening the coach page.

**Decisions (agreed 2026-12-23):**
- **A story in this epic, not a new one.** It's the same screen and dialog, and it reuses P33.5's actions (`admin_set_trainer_mode`, `admin_set_account_blocked`), which already record every change in `admin_actions`. A separate "admin moderation" epic can come later if warnings, reports or timed suspensions are wanted.
- **Revoke Trainer Mode is the P33.5 pause, unchanged.** The coach loses all access to clients' data at once (RLS), the clients stay linked and keep the coach's plans and workouts, and restoring brings everything back. No "revoke and unlink all": to separate a coach from clients for good, unlink them (P39.3).
- **Any account can be blocked:** coaches, gym owners, members, clients and athletes with no coach (e.g. a spam sign-up). Admin accounts can't be blocked, as in P33.5.
- **The undo lives on the chart too.** Rows flagged "Trainer Mode off" offer Restore Trainer Mode, and rows flagged "Blocked" offer Unblock, one tap each, as on the coach page. Only revoking and blocking ask first.

**Scope:**
- **A "⋯" menu per person row** replaces the single action button, so a row doesn't crowd on a phone. It lists only what applies:
  - the link action from P39.3 (Unlink, Remove, Cancel invite, or Change owner for an owner);
  - **Revoke Trainer Mode** for an account with Trainer Mode on, or **Restore Trainer Mode** for one flagged off;
  - **Block account** or **Unblock account**, except for admin accounts.
- **Confirmation for revoke and block**, with `ConfirmDialog` (P39.3), naming the person and reusing the coach page's explanations (`t.admin.account`):
  - "Revoke Trainer Mode for Juan? They go back to being an athlete. Trainer Mode and all their clients' data close to them right away. Their clients keep their plans and workouts, and restoring brings everything back."
  - "Block Juan's account? They can't sign in anymore and their sessions end; an app already open keeps working for up to an hour. Nothing is deleted, and unblocking restores access."
- **The person is the same everywhere:** someone shown in several places (a gym coach who also coaches personally) changes in all of them. The chart reloads after each action, so badges and menus update everywhere.
- **One small database change:** `admin_list_link_tree()` gains `person_is_admin`, so the chart hides Block for admins instead of letting the database refuse it. Changing the RPC's columns is a drop-and-create in one migration (the app in production reads columns by name, so an extra column is harmless), with pgTAP and integration updates.

#### Acceptance Criteria
- [x] From any person row, the admin can revoke or restore Trainer Mode (when it applies) and block or unblock the account (except admins), with the same effect as on the coach page, enforced by the database.
- [x] Revoking and blocking ask first in a dialog that names the person and says what happens. Go back, Escape and a tap outside change nothing. Restore and Unblock are one tap.
- [x] After any action, every place the person appears shows the new badges and menu without a manual reload. An error stays in the dialog (or on the row, for one-tap actions).
- [x] The row menu is keyboard- and screen-reader-usable (a button with the person's name, menu items, Escape closes), in English and Spanish.
- [x] pgTAP proves `person_is_admin` is right and still admin-only. Integration flow: revoke a coach from the chart's use case, and they lose client access while the client keeps their plans; restore brings it back; a blocked account can't sign in.

**Implementation notes (2026-12-23):**
- Migration `20261223144806_p39_4_link_tree_admin_flag.sql` drops and recreates `admin_list_link_tree()` with `person_is_admin` (one transaction, otherwise identical to P39.1). Rollback `supabase/rollbacks/p39_4_rollback.sql` puts P39.1's version back (proven locally: rollback, then re-apply). The app reads a missing column as `false`, so the order of deploys doesn't matter.
- **Row menu** (`RowMenu` in `AdminOrgChartPage`): a "⋯" button named "Actions for <name>" (`aria-haspopup="menu"`), a `menu` of `menuitem`s, and Escape or a click outside closes it. Person rows list the P39.3 link action first, then the access items; a personal coach's header lists the access items. Pending invites keep their single Cancel invite button.
- **Access items** (`accessItems(person)`): Restore Trainer Mode if flagged off, else Revoke if Trainer Mode is on; Unblock if blocked, else Block unless an admin. Revoke and Block open `ConfirmDialog` with "Revoke Trainer Mode for Kim?" / "Block Ana's account?" and the coach page's explanations (`t.admin.account`); Restore and Unblock are one tap, and a failure shows on that person's rows. `ConfirmDialog`'s pending state is now generic (`run`), shared by unlinking and access.
- `adminStore.setAccessFromChart(userId, { trainer } | { blocked })` calls P33.5's `setTrainerMode` / `setAccountBlocked`, then reloads the chart, so every place the person appears updates.
- Tests: pgTAP `33_link_tree_admin_flag_test.sql` (7), `orgChartAccess.int.test.ts` (2 flows: revoke pauses the coach everywhere in the chart, the client keeps the plan, restore brings it back; block stops sign-in and shows the badge, unblock restores, admins are flagged), page tests (the P39.3 ones now go through the menu, plus 6 for access: items per person, revoke and block dialogs, one-tap restore and unblock with a row error, no Block for admins, Spanish), and store and mapping tests.

---

## Out of scope (for now)
- A visual pan-and-zoom diagram.
- Showing ended links, and re-linking from the chart (people re-link with a new invite, as today).
- Notifying people about an admin unlink.
- Moving a person between coaches or gyms in one step, or bulk unlinks.
- "Revoke and unlink all" in one action, warnings, reports, timed suspensions, or private notes on accounts (a possible "admin moderation" epic later).
