# Epic 36 — Training Centers

MVP 5 (Organisations) · Status: **In Progress** (1/7) · [Roadmap](../roadmap.md)

## Epic Goal
Let a gym or training center use Reptor as one team. The owner brings in their coaches and members, and the gym's coaches share one pool of members, plans and templates, so whoever is on the floor can help any member at any hour. Independent coaching stays exactly as it is today.

Raised 2026-12-16 after interest from a gym owner. The rules below were agreed with the product owner on the same day. A story that needs to change a rule records the change here first.

## Rules
**Accounts and joining**
1. Every person has their **own account**. There are no shared gym logins: a gym laptop uses one Chrome profile per coach (a "shared computer" sign-in can come later).
2. A gym is an **organisation, not an account**. People belong to it with a role: `owner`, `coach` or `member`.
3. The app admin decides which accounts may create a gym (granted in admin mode, like coach access in P35.1).
4. Coaches join through the gym's **coach invite link**. Trainer Mode turns on with it, with no separate request.
5. Members join through the gym's **member link or QR code**, and agree that the gym's coaches can see and edit their training.
6. One account can belong to several gyms, and gets one environment per gym.

**Environments**
7. The mode switch shows **Athlete | Coach | one entry per gym**. A coach with no gym sees exactly what they see today, and a member never sees a gym environment.
8. **Personal and gym never mix.** Coach mode shows only the coach's own clients and templates. The gym environment shows only that gym's members and templates.
9. The gym environment looks and works like Coach mode, but for the gym's members, plans and templates.

**What's whose**
10. **Shared pool:** every gym coach and the owner can see, create, edit and comment on every gym member's gym plans, routines and workouts. Assigning a member to one specific coach is a later refinement.
11. **Gym templates belong to the gym** and are a separate world. They can't be copied into a coach's personal library, and personal templates can't be published to the gym.
12. Plans written for a member in the gym environment are **gym plans**. They stay editable by any gym coach after their author leaves, and "created by Leo" stays as credit.
13. A member's **workouts and history always belong to the member**. The gym only gets access to them.
14. The same person can be both a coach's **personal client** and a **gym member**. Those are two separate relationships, and ending one doesn't affect the other.

**Owner-only (critical) actions**
15. Only the owner can: create, revoke or regenerate invite links; remove a coach or a member; change gym settings (name, logo); and **delete** gym templates or a member's gym plans. Coaches create and edit. Every owner action is recorded.

**Leaving**
16. **A coach who leaves** (or is removed) loses the gym environment at once. The gym keeps its members, templates and plans, and the coach keeps everything personal.
17. **A member who leaves** (or is removed) keeps their account, history and gym plans, which become read-only to the gym. The gym's coaches keep read-only access to workouts from **before the leave date**, the same as P18.4 for a disconnected coach.

## Database design
Everything is **additive (expand-only)**. Existing rows get `org_id = null` and behave exactly as today; no existing condition is removed or narrowed.

**New tables.** RLS is on for all three, and they're written only through SECURITY DEFINER RPCs.
- `organizations`: `id`, `name`, `logo_path` (nullable), `created_by`, `created_at`, `updated_at`.
- `organization_members`: `org_id`, `user_id`, `role` (`owner`|`coach`|`member`), `status` (`active`|`left`), `joined_at`, `left_at`. Primary key `(org_id, user_id)`: one role per person per gym, so an owner who also coaches is just `owner`.
- `organization_invites`: `id`, `org_id`, `role` (`coach`|`member`), `code` (unique), `expires_at`, `revoked_at`, `created_by`. These are reusable links, because a QR code at the front desk is used by many people.
- An audit log of owner actions, either `admin_actions` extended with `org_id` or a separate `organization_actions` table. P36.1 decides.

**New columns.**
- `plans.org_id`, `routines.org_id`: nullable, referencing `organizations`, and immutable once set (like `user_id` today).
  - A gym plan for a member has `user_id = member`, `org_id = gym`.
  - A gym template has `org_id = gym`, `is_template = true` and `user_id = null`: it lives in no one's account. P36.5 confirms this against the current template rules (ADR 16).

**New private helpers.** SECURITY DEFINER, `search_path=''`, and not callable through the API.
- `is_org_staff(org)`: the caller is an active owner or coach of the gym.
- `is_org_owner(org)`: the caller is the gym's active owner.
- `is_org_staff_of_member(member, org)`: the caller is active staff, and the member is an active member of that gym.
- `can_org_staff_read_session(member, started_at)`: like `can_trainer_read_session`. Active membership, or a member who left, with workouts before `left_at`.

**Access rule changes.** Only **added `or` branches**, each scoped to rows with `org_id` set, or to gym members:
- `plans` and `routines` (with their children `routine_exercises`, etc.): gym staff read and write rows where `org_id` is their gym. Delete is owner-only.
- `workout_sessions` (and children): gym staff read members' workouts via `can_org_staff_read_session`. `review_client_session` also accepts gym staff.
- `profiles`: gym staff and members of the same gym can read each other's names.
- The personal-coach helpers (`is_active_trainer_of`, `is_linked_trainer_of`, `can_trainer_read_session`, `is_active_link`) **stay untouched**.

**App-side separation (rule 8).**
- Personal queries add `org_id is null`, and gym queries add `org_id = <gym>`.
- The athlete side shows all of the member's plans, with a gym badge on gym plans.
- `clone_plan_to_client` / `clone_routine_to_client` keep working for personal templates. Gym templates get their own assign RPC that sets `org_id`.

**Expand/contract notes.**
- Old cached apps never send `org_id`, so they keep creating personal rows exactly as today.
- An old app opened by a gym member shows gym plans as ordinary plans in Athlete mode. That's harmless, because the member owns them.
- Nothing is renamed or dropped in this epic.

## Regression safety
- **P36.1 begins with a "no organisation" pgTAP baseline**, `23_no_org_baseline_test.sql`. It pins today's personal coach/client access (reads, writes, workouts, feedback, templates, clones), and it's written and green *before* any access rule changes.
- **Every story:** all existing pgTAP and integration suites pass **unchanged**. Any edit to an existing test is called out and justified in the PR.
- **Every access rule story** adds pgTAP for: gym owner, gym coach, a coach of **another** gym, an ex-coach, an ex-member (before and after the leave date), a non-member, anon, and the **personal ↔ gym separation** (a person who is both a personal client and a gym member).
- **Every story** adds an integration flow driving the real use cases. The unit tests stay network-free.
- Before merge, the PR's `migration-plan` output is reviewed. After deploy: the advisors, the live schema fingerprint, and a smoke check of the live bundle and of the athlete and coach flows on the live app.
- Every migration has a tested rollback in `supabase/rollbacks/`.

## Stories
- [x] **P36.1 — Gym foundation:** the no-org baseline tests first. Then the tables, roles and helpers; admin grants "can create a gym"; the owner creates the gym (name) from Profile. There's no coach or member UI yet.
  - **Implementation notes (2026-12-17):**
    - **Baseline first:** `23_no_org_baseline_test.sql` (32 checks) was committed on its own, green on the pre-Epic 36 schema, before the migration. Every existing pgTAP and integration file passes unedited.
    - **Migration** `20261217001345_p36_1_gym_foundation` (rollback `p36_1_rollback.sql`, tested). Tables: `organizations`, `organization_members`, `gym_creators` (who the admin allowed), and `organization_actions` (the owner log, now `create_gym`). The audit-log question is settled: a separate table, because owner actions aren't admin actions.
    - **Invites move to P36.2**, where they're used.
    - **Reading:** a member reads their gym; staff read every membership in it; anyone reads their own. Writes go only through RPCs, even for the owner. `admin_actions` now also allows `grant_gym` / `revoke_gym`. No existing table, policy or helper changed.
    - **Helpers:** `private.is_org_member`, `is_org_staff`, `is_org_owner` and `is_org_staff_of_member(member, org)`. An ex-member (`left`) is none of them.
    - **RPCs:** `can_create_organization()`, `create_organization(name)` (trimmed, 1–80 characters, one owned gym per account), and the admin-only `admin_set_gym_creator(user, allowed)` and `admin_get_gym_status(user)`. Removing the permission keeps an existing gym.
    - **App:** `Organization` entities, `IOrganizationRepository` / `SupabaseOrganizationRepository` (memberships read with the gym embedded), and the use cases `GetMyOrganizations`, `CanCreateOrganization`, `CreateOrganization` (AppErrors `gymNameRequired` / `gymNameTooLong`), `SetGymCreator` and `GetGymStatus`.
    - **Stores:** `organizationStore` is not persisted, cleared in `resetUserStores()`, and drops a late answer after sign-out. `adminStore` gains `gymStatus`, `fetchGymStatus` and `setGymCreator`.
    - **UI:** `GymSection` on Profile, hidden unless the account belongs to a gym or may create one; strings in `messages/organizations.ts`. The admin coach page's Account panel gets a gym row (allow or remove, owned gym). To make someone a gym owner, approve them as a coach first, then allow the gym on their coach page.
    - **Tests:** pgTAP `24_gym_foundation_test.sql` (44 checks), `organizations.int.test.ts` (2 flows), and unit tests for the store, the Profile section and the admin row. The unit setup starts every test with no gyms.
- [ ] **P36.2 — Joining and leaving:** coach and member invite links and QR codes (owner creates and revokes them), the member's consent screen, leaving a gym, and the owner removing people. Joining as a coach turns Trainer Mode on.
- [ ] **P36.3 — Gym environment shell:** the gym entry in the mode switch, the gym's members list, and the member detail page (reusing the client detail screens, read-only for now).
- [ ] **P36.4 — Gym plans and routines:** `org_id` columns; gym staff create and edit members' gym plans and routines; owner-only delete; a gym badge on the athlete side; the personal/gym filters.
- [ ] **P36.5 — Gym template library:** gym templates (create, edit, assign to members); owner-only delete; no copying between personal and gym.
- [ ] **P36.6 — Workouts and feedback:** gym staff see members' workouts and progress, and leave feedback; the ex-member read-only rule.
- [ ] **P36.7 — Owner dashboard:** coaches, members, recent activity, members going quiet; gym settings (name, logo); the owner action log.

**Later (not in this epic):** assigning a member to a specific coach, gym branding in the title bar, a head-coach or manager role, gym billing (manual first, as in P33.4), the shared-computer sign-in, and a gym display or tablet mode.

**Related:** P35.2 (coach invite links) is on hold until P36.2, so invite links are built once for independent coaches and gyms.
