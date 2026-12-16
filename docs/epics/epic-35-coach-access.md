# Epic 35 — Coach Access

MVP 4 (Reptor 2.0) · Status: **In Progress** (1/2) · [Roadmap](../roadmap.md)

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
- [ ] **P35.2 — Coach invite links** (A)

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
**Scope (to refine before starting):** in admin mode, "Create coach invite" makes a single-use link with an expiry (for example 14 days) to paste in an Instagram DM. Opening it signs in with Google if needed (invite deep links already survive sign-in), turns Trainer Mode on, and lands in Trainer Mode. A used, expired or revoked link explains itself. The admin sees open links and can revoke them.
