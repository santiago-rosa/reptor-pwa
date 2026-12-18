# Epic 36 — Training Centers

MVP 5 (Organisations) · Status: **In Progress** (9/10) · [Roadmap](../roadmap.md)

## Epic Goal
Let a gym or training center use Reptor as one team. The owner brings in their coaches and members, and the gym's coaches share one pool of members, plans and templates, so whoever is on the floor can help any member at any hour. Independent coaching stays exactly as it is today.

Raised 2026-12-16 after interest from a gym owner. The rules below were agreed with the product owner on the same day. A story that needs to change a rule records the change here first.

## Rules
**Accounts and joining**
1. Every person has their **own account**. There are no shared gym logins: a gym laptop uses one Chrome profile per coach (a "shared computer" sign-in can come later).
2. A gym is an **organisation, not an account**. People belong to it with a role: `owner`, `coach` or `member`.
3. **Only the app admin creates gyms** and links each one to its owner by email (any account that has signed in once; it needn't be a coach). The admin sees every gym and can change its owner; the previous owner stays as a coach. (Decided 2026-12-17.)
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
- [x] **P36.1 — Gym foundation:** the no-org baseline tests first. Then the tables, roles and helpers. **Only the app admin creates gyms** (in a new admin Gyms page) and links each one to its owner by email; the admin sees every gym. Profile lists the user's gyms with their role. There's no coach or member UI yet.
  - **Changed 2026-12-17** (before merge): the first version let the admin *allow* an account to create its own gym. Replaced by admin-only creation, so the admin controls every gym during the beta, and the owner no longer has to be a coach first.
  - **Implementation notes (2026-12-17):**
    - **Baseline first:** `23_no_org_baseline_test.sql` (32 checks) was committed on its own, green on the pre-Epic 36 schema, before the migration. Every existing pgTAP and integration file passes unedited.
    - **Migration** `20261217001345_p36_1_gym_foundation` (rollback `p36_1_rollback.sql`, tested). Tables: `organizations`, `organization_members` and `organization_actions` (the gym's own log: `create_gym`, `set_owner`). The audit question is settled: gym actions get their own table, separate from `admin_actions`.
    - **Invites move to P36.2**, where they're used.
    - **Reading:** a member reads their gym; staff read every membership in it; anyone reads their own. Writes go only through RPCs, even for the owner. `admin_actions` now also allows `create_gym` / `set_gym_owner`. No existing table, policy or helper changed.
    - **Helpers:** `private.is_org_member`, `is_org_staff`, `is_org_owner` and `is_org_staff_of_member(member, org)`. An ex-member (`left`) is none of them.
    - **RPCs (admin only):**
      - `admin_create_organization(name, owner_email?)`: name trimmed, 1–80 characters; nothing is created if the email has no account.
      - `admin_set_organization_owner(org, email)`: works for any account that has signed in once, coach or not. The previous owner stays as a coach, and someone who left is promoted back in. One owned gym per account.
      - `admin_list_organizations()`: owner, coaches, members, created date.
    - **App:**
      - `Organization` / `AdminOrganization` entities.
      - Use cases: `GetMyOrganizations`, `ListAdminOrganizations`, `CreateAdminOrganization`, and `SetOrganizationOwner`, which checks the email (`invalidEmail`, plus the `gymNameRequired` / `gymNameTooLong` AppErrors).
      - Stores: `organizationStore` is memberships only, not persisted, and cleared in `resetUserStores()`. `adminStore` gains `organizations`, `fetchOrganizations`, `createOrganization` and `setOrganizationOwner`.
    - **UI:** the admin header has a **Gyms** link to `/admin/gyms` (`AdminGymsPage`): a create form (name, optional owner email) and a gyms table with inline "Link owner" / "Change owner". Profile shows `GymSection`, hidden unless the user is in a gym. Strings live in `messages/organizations.ts`.
    - **Tests:**
      - pgTAP `24_gym_foundation_test.sql` (46 checks). Gyms are looked up by the creating test admin, because the integration suites commit gyms too.
      - `organizations.int.test.ts` (3 flows).
      - Unit tests for the stores, the Gyms page and the Profile section.
- [x] **P36.2 — Joining and leaving:** coach and member invite links and QR codes (owner creates and revokes them), the member's consent screen, leaving a gym, and the owner removing people. Joining as a coach turns Trainer Mode on.
  - **Decisions (2026-12-17):**
    - **Links:** one live link per role per gym, owner only. The **coach link expires after 7 days**, because it gives Trainer Mode and access to every member. The **member link doesn't expire**, so a printed QR keeps working. Making a new link turns the old one off.
    - **Coach access:** a coach link can't undo an admin revoke (P33.5).
    - **Leaving and removing:** the owner can't leave (the admin changes owners). A removed person could rejoin with a still-live link, which the remove dialog says, so the owner makes a new link if needed.
    - **Names:** staff read everyone who is or was in their gym; a member reads only the current staff, never other members.
    - **Owner's page for now:** management lives at `/gyms/:orgId`, reached from Profile, until the gym environment (P36.3).
  - **Implementation notes (2026-12-17):**
    - **Migration** `20261217144504_p36_2_gym_joining` (rollback tested). It adds `organization_invites` (12-character codes, a partial unique index for one live link per role, readable only by the owner) and `private.can_see_in_org` with a **new** `profiles_select_org` policy, so the existing `profiles_select` is unchanged.
    - **RPCs:** `create_organization_invite`, `revoke_organization_invite`, `get_organization_invite` (gym, role, usable, my role, coach access revoked), and `join_organization`. Joining as a coach sets `is_trainer` and an approved coach-access row. Then `leave_organization` and `remove_organization_member`. Joins, leaves, removals and link changes go to `organization_actions`.
    - **App:** eight small use cases on `IOrganizationRepository`, and `organizationStore` with management data, join and leave (drops late answers after sign-out or after leaving a gym).
    - **Pages:** `JoinGymPage`, which reloads the profile after a coach join so Trainer Mode shows at once, and `GymManagePage`. The QR code is drawn on the device with `qrcode` (a new dependency, loaded only there, its own ~23 kB chunk), with an SVG download for printing.
    - **Profile → Gym:** "Manage" for the owner, "Leave" with a confirmation for others.
    - **Redirect:** `postLoginRedirect` also remembers `/gym/join/:code`.
    - **Tests:** pgTAP `25_gym_joining_test.sql` (51 checks); `gymJoining.int.test.ts` (3 flows, including a removed coach keeping Trainer Mode and their personal client); unit tests for the store, both pages, the Profile section and the redirect. The no-org baseline and every pre-Epic 36 test pass unedited.
    - **Unrelated:** `npm audit` reports 5 issues already on `main` (build tools: `cross-spawn`, and `glob` via Workbox); `qrcode` adds none.
- [x] **P36.3 — Gym environment shell:** the gym entry in the mode switch, the gym's members list and coaches list, and the owner's Invite section moved inside the gym.
  - **Changed 2026-12-17:** the member detail page moved to P36.4. Until gym coaches can read members' plans (P36.4) and workouts (P36.6), it would be an empty screen in production.
  - **Implementation notes (2026-12-17):**
    - **No database change.**
    - **Mode switch:** `ModeSwitch` shows Athlete, Trainer (with Trainer Mode on) and **one entry per gym where the user is owner or coach**, never one they're only a member of. It hides itself with fewer than two options, so athletes never see it, and loads the user's gyms once per session. A gym owner without Trainer Mode gets Athlete and their gym. `gymHome(orgId)` lives in `modeMemory`.
    - **Shared shell:** `WorkspaceLayout` holds the sidebar, mobile header and bottom nav, and the mode switch now sits on its own row under the brand. `TrainerLayout` uses it, and its existing tests pass unchanged. `GymLayout` uses it with the gym's name as a subtitle and Members, Coaches and Invite (owner only).
    - **Routes:** `/gyms/:orgId` is guarded by `RequireGymStaff`, which lets in owners and coaches, sends members and outsiders to `/routines`, and offers a retry offline. It contains `members`, `coaches` and `invite`, and anything unknown goes to `members`. The P36.2 page at `/gyms/:orgId` is replaced by these.
    - **Pages:** `GymPeoplePage` lists members or staff, with search and a member count; only the owner sees Remove. `GymInvitePage` holds the links; a coach opening it lands on Members. `GymInviteCard` and `GymPersonRow` are split out as components.
    - **Profile → Gym:** "Open" for staff, "Leave" for coaches and members.
    - **Tests:** unit tests for the mode switch, the guard, the lists, the Invite page (the P36.2 management-page cases moved here) and the Profile section. All 580 pgTAP checks and 74 integration tests pass unchanged.
- **P36.4 was split in two (2026-12-17)** so the access-rule change reviews on its own:
- [x] **P36.4a — Gym plans in the database:** `org_id` columns, the gym access rules, the member's gym badge, and Trainer Mode filtered to personal plans. No coach UI yet; nothing changes in production until a gym plan exists.
  - **Implementation notes (2026-12-17):**
    - **Migration** `20261217220234_p36_4a_gym_plans` (rollback tested). It adds nullable `plans.org_id` and `routines.org_id`, with partial indexes. `private.guard_org_rows` keeps `org_id` immutable, lets only the gym's staff set it on a current member's row, and allows no gym templates yet (P36.5).
    - **New policies only**, each scoped to `org_id is not null`, OR'd with the existing ones:
      - staff read a member's gym rows, also after the member leaves (`is_org_staff_of_member_ever`), while writes and edits need a current member;
      - the member reads their own gym rows, even after leaving, but can't edit or delete them (the existing rules already said so for coach-written items);
      - only the owner deletes;
      - `routine_exercises` gets insert, update and delete for gym routines, because saving a routine replaces its rows. Reading already follows the routine.
    - **Two existing functions extended for gym rows only:**
      - `enforce_routine_plan_owner`: a routine and its plan must also share `org_id`. For gym rows the authors may differ (any coach files into any gym plan), while personal rows still need the same author.
      - `guard_exercise_reference`: a gym routine may use the custom exercises of the gym's coaches or of the member. **A first version broke an existing check**: `09_custom_exercises_test` caught that workout rows share the function and have no `routine_id`, and the branch is now nested.
    - **App:**
      - `Plan` and `Routine` gain `orgId` and `orgName`, present only on gym rows, so personal items keep their exact shape.
      - The repositories embed the gym's name. A coach's view of a client (`findAll(targetUserId)`) adds `org_id is null`, so personal and gym never mix, even for someone who is both a personal client and a gym member. The athlete's own list shows everything.
      - `GymBadge` (the gym's name, or "Gym" after leaving) appears on plan and routine cards next to the coach badge.
    - **Tests:** pgTAP `26_gym_plans_test.sql` (34 checks: the shared pool, owner-only delete, refused writes, custom exercises, a personal coach never seeing gym plans, leaving) and `gymPlans.int.test.ts` (2 flows).
    - **Repository tests:** their fake query objects gained the `.is()` step the new filter uses, plus new cases. No other existing test changed.
- [x] **P36.4b — Member detail with gym plans and routines:** the member detail page (moved from P36.3), where gym staff create, edit and file a member's gym plans and routines, reusing the coach's builder; owner-only delete.
  - **Implementation notes (2026-12-18):**
    - **No database change:** it builds on P36.4a's rules.
    - **Data layer:** `findAll(targetUserId, orgId)` on the plan and routine repositories gets a third scope, one gym's items, besides "all" (your own library) and "personal" (a coach's client view). `CreatePlanInput` and `CreateRoutineInput` take `orgId`, sent as `org_id`. The use cases pass it through, and every existing call behaves as before.
    - **Store:** `gymMemberStore`, separate from Trainer Mode's `clientDetailStore` so personal coaching is untouched. It loads one member's gym items, writes to the loaded member and gym, drops a slower answer for a member already left, is never persisted, and is cleared on sign-out.
    - **Member page** `/gyms/:orgId/members/:memberId` (`GymMemberDetailPage`): plans with their routines, unfiled routines, and who wrote each ("by Leo" or "by you"). Any coach adds a plan or routine, renames, edits, and files into any plan. Delete, with a confirmation, is only for the owner (the database enforces it too). Member names in the Members list link here.
    - **Builder** `…/routines/new[?planId=]` and `…/routines/:routineId/edit` (`GymRoutineBuilderPage`): wraps the shared `RoutineBuilderForm` with a draft scope `gym:<org>:<member>`, so it never mixes with a personal draft. It offers all of the member's gym plans; delete only for the owner. Trainer Mode's builder is unchanged.
    - **Also fixed** (a gap in the self-update work, ADR 53): the routine draft lives only in memory, and the exercise picker is a screen change, so a waiting update applied there would have lost a half-built routine, including in the athlete's own builder. An open draft now holds the update, like a workout does.
    - **Tests:** `gymMemberStore.test.ts`, `GymMemberPages.test.tsx` (8 cases) and a repository case for the gym scope. `gymMemberPlans.int.test.ts` covers two coaches sharing and filing into each other's plans, the author keeping credit, owner-only delete, the member seeing the gym badge, and a personal coach of the same member seeing nothing.
    - **Remaining:** templates and AI import inside the gym (P36.5), and workouts and progress on the member page (P36.6).
- **P36.5 was split in two (2026-12-18)**, like P36.4. **Decided 2026-12-18: gym templates are owned by the gym** (in no person's account), not kept in the owner's account.
- [x] **P36.5a — Gym templates in the database:** owner-less gym templates, the staff's shared access, owner-only delete, and assigning a template to a member. Rule 11 is enforced both ways.
  - **Implementation notes (2026-12-18):**
    - **Migration** `20261218151742_p36_5a_gym_templates` (rollback tested). A gym template is `is_template = true`, `org_id = gym`, `user_id = null`, so it survives an owner change and coaches leaving.
    - **`guard_org_rows`** accepts gym templates written by the gym's staff, and refuses one in a person's account (`22023`). Gym rows for a member are checked as before.
    - **`enforce_routine_plan_owner`** compares `user_id` with `is not distinct from`, so a template routine files into a template plan (both null). Every row that has an owner behaves the same.
    - **New policies:** the staff read, write and edit the gym's templates; only the owner deletes; members and outsiders never see them. `routine_exercises` gets write policies for gym template routines.
    - **RPCs** `clone_gym_plan_to_member` and `clone_gym_routine_to_member` (SECURITY INVOKER, like the personal clones) deep-copy a gym template into a current member's gym plans, credited to the coach who assigns it.
    - **Rule 11:** the personal `clone_*_to_client` only take the caller's own templates, and the gym clones only gym templates. Both directions answer "Template not found".
    - **No app change:** the personal template lists already read only the caller's account, so gym templates never show there, which the integration flow proves through `GetTemplates`.
    - **Tests:** pgTAP `27_gym_templates_test.sql` (39 checks: sharing, refused writes, visibility, assigning, rule 11, owner-only delete, a coach leaving, an owner change) and `gymTemplates.int.test.ts`. `_helpers.psql` gained `tests.gym_template_plan` and `tests.gym_template_routine`, since owner-less rows can't be found by owner. `26_gym_plans_test` R6 passes unedited: a gym template in a person's account is still refused, now with a clearer message.
- [x] **P36.5b — The gym's Templates page:** build gym templates (the shared builder), browse them, and assign them to one or more members; owner-only delete.
  - **Implementation notes (2026-12-18):**
    - **No database change:** it builds on P36.5a.
    - **Owner-less rows in the data layer:** the plan and routine repositories accept `targetUserId: null` to mean "the gym's own template, which has no owner". Their find, update, delete and file calls then filter `user_id is null`; everything else still uses `.eq('user_id', …)`, so existing calls send the same queries. `DeletePlan` and `DeleteRoutine` pass `null` through instead of treating it as "me".
    - **Repository and use case additions:** `findTemplates(orgId)` lists a gym's templates; `save` stores a template with `orgId` and no owner; `cloneToGymMember` calls the P36.5a RPCs. `GetTemplates.execute(orgId?)` and the new `CloneGymPlanToMembers` / `CloneGymRoutineToMembers` reuse the personal assign's per-recipient `cloneToEach`, so one failure doesn't block the others.
    - **Store:** `gymTemplateStore` is separate from Trainer Mode's `templateStore` (rule 11). It's never persisted and is cleared on sign-out.
    - **UI:**
      - a **Templates** item in the gym's menu, for every staff member;
      - `/gyms/:orgId/templates` (`GymTemplatesPage`): plans with their routines, loose routines, and who wrote each. Any coach creates, renames, edits and assigns; delete, with a confirmation, is only for the owner;
      - `AssignToMembersModal` picks from the gym's current members, never personal clients, and shows each result;
      - `…/templates/routines/new|:id/edit` (`GymTemplateBuilderPage`): the shared builder, with draft scope `gym-templates:<org>`.
    - **Not in this story:** AI import into the gym's templates (Trainer Mode has it). It can come later if gyms ask.
    - **Tests:** repository cases (the gym template query, the owner-less save, update and delete, the RPC), `gymTemplateStore.test.ts`, `GymTemplatePages.test.tsx` (6 cases), and `gymTemplatesApp.int.test.ts`. That flow builds, shares, edits, assigns and deletes through the app's use cases, and keeps personal templates apart.
- [x] **P36.6 — Workouts and feedback:** gym staff see members' workouts and progress, and leave feedback; the ex-member read-only rule.
  - **Implementation notes (2026-12-18):**
    - **Migration** `20261218160237_p36_6_gym_workouts` (rollback tested).
    - **Reading:** a new `workout_sessions_select_gym_staff` policy via `private.can_org_staff_read_session`. A current member's workouts are readable; for a member who left, only workouts from before `left_at` (rule 17, like P18.4). Exercises and sets follow, since their policies check the parent workout.
    - **Workouts aren't tagged with a gym:** joining a gym lets its coaches see the member's training, as the join page's consent says, the same way a personal coach sees a client's.
    - **Feedback:** `review_client_session` also accepts `private.is_org_staff_of_current_member`, so ex-members are read-only. There's still one feedback slot per workout, `reviewed_by` shows who wrote it, and the P20.2 guard still blocks direct writes. Personal coaching is unchanged (the no-org baseline covers its feedback).
    - **App:** `gymMemberStore` also loads the member's workouts (newest first), serves one from the list or the server, and keeps feedback in step. The member page gains **Plans | Workouts | Progress** tabs, kept in the URL (`?tab=`) so coming back from a workout lands on Workouts.
    - **Workout page** `…/members/:memberId/workouts/:sessionId` (`GymSessionDetailPage`): reuses `SessionDetailView` and the `SessionReviewPanel` feedback form. Progress reuses `ExerciseProgressView`.
    - **Not in this story:** a gym "needs your feedback" list, like P30.2's (a candidate for the owner dashboard, P36.7), and a UI for ex-members' history (the database already allows the read).
    - **Tests:** pgTAP `28_gym_workouts_test.sql` (24 checks: reading with exercises and sets, the leave date, no direct writes, feedback by coach or owner, refused for ex-members, strangers, other members and coaches who left, a returning member, the personal coach unchanged), store cases, `GymWorkoutPages.test.tsx` (5 cases) and `gymWorkouts.int.test.ts`.
- **P36.7 was split in two (2026-12-18)**, because the logo needs Supabase Storage, which the app doesn't use yet, and nothing shows a gym logo until title-bar branding (Later). **Decided 2026-12-18:** every staff member sees the overview; only the owner sees Settings (name, action log).
- [x] **P36.7a — Gym dashboard:** the overview (head counts, workouts waiting for feedback, members going quiet, recent activity), renaming the gym, and the owner's action log.
  - **Implementation notes (2026-12-18):**
    - **Migration** `20261218162556_p36_7a_gym_dashboard` (rollback tested against data). No table policy changes.
      - `organization_actions` gains a nullable `detail` and the `rename` action. `create_organization_invite` / `revoke_organization_invite` keep their checks and effects and now record the link's role there; older entries stay `null`.
      - `get_organization_member_activity(org)` (staff): each **current** member's join date, latest finished workout, and finished workouts started in the last 7 and 30 days. Only counts; the staff could already read the workouts (P36.6).
      - `rename_organization(org, name)` (owner): trimmed, 1–80 characters, logged with the new name.
      - `list_organization_actions(org, limit)` (owner): newest first, at most 500. Names come back only for people who are or were in the gym, so the app admin (who creates the gym and links its owner) has none and shows as "Reptor". The table itself stays unreadable.
    - **App:**
      - `GetGymMemberActivity`, `GetGymActionLog` and `RenameGym` (the `gymNameRequired` / `gymNameTooLong` AppErrors, as for the admin's create). `GetPendingReviews.forAthletes(ids)` is P30.2's list for any athletes; the gym passes its current members, so an ex-member's older history stays out.
      - `gymDashboardStore` (activity, then the feedback list, whose failure leaves it empty, never the dashboard; and the log). Never persisted, cleared on sign-out. `organizationStore.rename` updates the gym's name in the user's gyms, so the title and mode switch follow.
      - `summarizeGymActivity` (plain inputs): "going quiet" means no finished workout for `GYM_QUIET_DAYS` (14) days, counted from joining for a member with none, so a new member isn't flagged.
    - **UI:**
      - **Overview** (`/gyms/:orgId/overview`) is now the gym's home (`gymHome`; it was Members), for every staff member: four counts, the reused `PendingFeedbackList` (it now takes `nameOf` / `sessionPath`, Trainer Mode unchanged), Going quiet and Recent activity, each opening the member. An empty gym offers the owner the member link.
      - **Settings** (`/gyms/:orgId/settings`, owner; a coach lands on the overview): rename, and the action log in words. It sits in the sidebar, and on phones behind a Settings button on the overview, so the bottom bar keeps five items (`WorkspaceNavItem.sidebarOnly`).
    - **Tests:** pgTAP `29_gym_dashboard_test.sql` (29 checks: counts for finished workouts only, current members only, staff-only activity, owner-only rename and log, another gym's owner, a personal coach, anon, the log's names and details). `gymDashboard.int.test.ts` (2 flows); unit tests for the repository, the summary, the store (`gymDashboardStore.test.ts`), the rename in `organizationStore.test.ts`, and `GymDashboardPages.test.tsx` (9 cases).
    - **Existing tests changed** (the gym's home moved): `GymSection.test.tsx` and `ModeSwitch.test.tsx` now expect `/overview`, and in `GymPages.test.tsx` a coach opening Invite lands on the overview. The pgTAP and integration suites pass unedited.
    - **Not in this story:** a "needs feedback" count on the gym's menu item (Trainer Mode has one), and the logo (P36.7b).
- [ ] **P36.7b — Gym logo:** the owner uploads a logo (Supabase Storage bucket and its access rules), shown in the gym's space. Waits until a gym asks for it or title-bar branding is scheduled.

**Later (not in this epic):** assigning a member to a specific coach, gym branding in the title bar, a head-coach or manager role, gym billing (manual first, as in P33.4), the shared-computer sign-in, and a gym display or tablet mode.

**Related:** P35.2 (coach invite links) is on hold until P36.2, so invite links are built once for independent coaches and gyms.
