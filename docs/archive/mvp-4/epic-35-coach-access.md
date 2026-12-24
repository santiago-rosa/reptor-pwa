# Epic 35 — Coach Access

MVP 4 (Reptor 2.0) · Status: **Done** (2/2), 2026-12-22 · [Roadmap](../../roadmap.md)

## Epic Goal
Decide who coaches on Reptor, with as little friction as possible for the coaches you want. Until now any signed-in account could switch on its own Trainer Mode with one tap, and even straight through the API, because `profiles.is_trainer` was writable by its owner. Data was never at risk, since RLS only shows a coach clients who accepted their invite. The risk was to the business: free use of the coach product, spam invites, and a coach list that isn't the owner's to decide.

Agreed 2026-12-16: **invite links** (A) for coaches recruited on Instagram, where the coach does nothing extra, plus **request and approve** (B) for coaches who find Reptor on their own. An instant trial capped at a few clients (C) waits for the public launch.

## Definition of Done
- No account can switch on its own Trainer Mode, proven by pgTAP and an integration flow.
- An athlete can request coach access and the admin can approve or decline it from admin mode.
- The admin can create a coach invite link that turns Trainer Mode on when it is used.
- Everyone who was a coach before Epic 35 keeps Trainer Mode.

## Stories
- [x] **P35.1 — Lock Trainer Mode and request & approve** (B)
- [x] **P35.2 — Coach invite links** (A)

The lock-down ships with request & approve: on its own, it would leave the old "Become a Trainer" button with nothing to do between merges.

---

### P35.1 — Lock Trainer Mode and request & approve
**Scope:**
- The database stops accepting `is_trainer` from the app (column grant revoked). Only SECURITY DEFINER functions change it.
- Profile → Coaching: "Request coach access" replaces "Become a Trainer". After asking, the card shows "Request sent" with a "Tell us about you on WhatsApp" button (prefilled with the account). If declined, it says so and offers "Ask again".
- Admin overview: a "Coach requests" panel (hidden when empty) lists pending requests, oldest first, with Approve and Decline. Approving switches Trainer Mode on and refreshes the numbers and the coaches table.
- No notifications. The athlete sees the approval the next time they open Profile.

#### Acceptance Criteria
- [x] An athlete (and a coach) gets 42501 when writing `is_trainer`, even alongside `full_name`. The name stays writable, and existing coaches keep Trainer Mode.
- [x] `request_coach_access()` creates a pending request. Asking again is harmless, a coach is already `approved`, and a declined athlete can ask again.
- [x] Only the admin lists requests (`admin_list_coach_requests`) and decides them (`admin_decide_coach_request`). A decided or missing request is `P0002`, so nobody becomes a coach without asking.
- [x] `coach_access_requests` is unreadable and unwritable through the API. Approval records which admin decided.
- [x] Profile shows request, pending (with WhatsApp when configured) and declined states, in English and Spanish. Opening Profile after approval reloads the profile, so "Switch to Trainer Mode" appears without signing out.
- [x] The admin overview lists pending requests with Approve/Decline. An error stays on its row.

**Implementation notes (2026-12-16):**
- Migration `20261216202518_p35_1_coach_access_requests.sql`, rollback `supabase/rollbacks/p35_1_rollback.sql`. RPCs: `my_coach_access()` (`approved` whenever `is_trainer`, else the request's status, else `none`), `request_coach_access()`, and the admin-only `admin_list_coach_requests()` and `admin_decide_coach_request(user, approve)`.
- **Contract step, accepted:** a cached old PWA that taps "Become a Trainer" gets a permission error until it updates itself (about 10 users on 2026-12-16).
- App: `CoachAccessStatus` (`domain/entities/CoachAccess.ts`). `GetCoachAccess` / `RequestCoachAccess` replace `EnableTrainerMode`, and `ListCoachRequests` / `DecideCoachRequest` are new. `profileStore.coachAccess` is not persisted and is cleared on reset. UI: `CoachAccessCard`, `AdminCoachRequests`, and strings in `messages/coachAccess.ts`.
- Tests: pgTAP `21_coach_access_test.sql` (33 checks), `coachAccess.int.test.ts` (3 flows). The integration harness now grants Trainer Mode to fixture coaches as the database owner (`grantTrainerMode`).

### P35.2 — Coach invite links
**Scope (as first drafted):** in admin mode, "Create coach invite" makes a single-use link with an expiry (for example 14 days) to paste in an Instagram DM. Opening it signs in with Google if needed (invite deep links already survive sign-in), turns Trainer Mode on, and lands in Trainer Mode. A used, expired or revoked link explains itself. The admin sees open links and can revoke them.

**Scope (refined 2026-12-22):**
- **The link:** `reptor.app/coach/join/<code>` (12 characters, case-insensitive). Single-use, valid 14 days, with an optional private note (≤ 80) on who it's for. Several can be open at once. It survives sign-in like the other join links, including the jump out of Instagram's browser (P38.1).
- **Opening it:** a page that says which account will get Trainer Mode, with "Turn on Trainer Mode" and "Not now". Accepting turns Trainer Mode on, marks any pending request approved, uses the link up and offers "Go to Trainer Mode".
- **When it can't be used:** an unknown, used, expired or revoked link explains itself. An account that's already a coach is told the link isn't needed, and an account whose coach access the admin turned off (P33.5) is refused with a WhatsApp button. In both cases the link stays open. Whoever used a link sees "Trainer Mode is on" if they open it again.
- **Admin overview:** a "Coach invites" panel to create a link (copied straight away), copy open links, turn them off, and see links closed in the last 30 days (who used it and when, or when it was turned off or expired).

#### Acceptance Criteria
- [x] Only the admin creates, lists and revokes coach invite links (`42501` for anyone else). `coach_invites` is unreadable and unwritable through the API.
- [x] Using an open link turns Trainer Mode on and settles a pending request. A used, expired, revoked or unknown link is `P0002`, and two people can't both use one link.
- [x] An existing coach (`23505`) and a revoked account (`42501`) are refused, and the link stays open.
- [x] The join page covers every state in English and Spanish and lands a new coach in Trainer Mode. The admin panel creates, copies and turns off links and shows what happened to closed ones.
- [x] Every creation and revocation is recorded in `admin_actions`.

**Implementation notes (2026-12-22):**
- Migration `20261222224916_p35_2_coach_invite_links.sql`, rollback `supabase/rollbacks/p35_2_rollback.sql` (proven locally: rollback, then re-apply). RPCs: `admin_create_coach_invite(label)`, `admin_list_coach_invites()`, `admin_revoke_coach_invite(id)`, `get_coach_invite(code)` and `accept_coach_invite(code)`, plus the private helpers `coach_invite_status` (one rule for open / used / revoked / expired) and `coach_access_revoked`. `admin_actions` gains `create_coach_invite` and `revoke_coach_invite`. **Caught by the gym pgTAP suites:** the first draft rebuilt that check from P33.5's list and dropped P36.1's `create_gym` / `set_gym_owner`, which would have broken creating gyms on live.
- App: `CoachInvite` / `CoachInviteLookup` (`domain/entities/CoachInvite.ts`). The admin use cases `CreateCoachInvite`, `ListCoachInvites` and `RevokeCoachInvite` go through `adminStore`. `LookupCoachInvite` and `AcceptCoachInvite` go through `profileStore`, which reloads the profile after accepting so Trainer Mode shows without signing out. UI: `AdminCoachInvites` on the admin overview, `JoinCoachPage` at `/coach/join/:code`, `utils/coachInviteLinks.ts`. `postLoginRedirect` now also remembers `/coach/join/…`. Strings are in `messages/coachAccess.ts` (`coachInvites`, `coachJoin`). See ADR 57.
- Tests: pgTAP `30_coach_invites_test.sql` (47 checks), `coachInvites.int.test.ts` (3 flows), `JoinCoachPage.test.tsx` (12), admin panel tests in `AdminPages.test.tsx` (4), and store, use case and redirect tests.

