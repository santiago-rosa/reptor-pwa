# Reptor PWA — Roadmap

High-level status of MVPs and epics. Story-level tracking lives in each epic file. Statuses: `Not Started`, `In Progress`, `Parked`, `Done`.

**Where epic files live:** open epics (any story left, even parked) are in [`epics/`](epics/). A fully shipped epic moves to `archive/<mvp>/` (`mvp-0` … `mvp-4`, `cross-cutting` for the security and test-infra epics); MVP 5 gets `archive/mvp-5/` when its first epic ships.

## Now
- **In progress:** [P26.3](epics/epic-26-exercise-demonstrations.md) more exercise demos. Batch 3 is live (2026-12-24): 10 new demos with physics checks and 17 live ones fixed, published as `v2` (97 / 826 catalog exercises).
- **In progress:** [Epic 42](epics/epic-42-client-payments.md) client payments for coaches (agreed 2026-12-24: transfers to the coach's alias, recorded or confirmed in the app; no money through Reptor). **P42.1** payment settings and client fees, **P42.2** monthly charges, recording payments and status, **P42.3** the Payments page grouped by who's overdue, due and paid, and **P42.4** extra charges are live (2026-12-24 to 2026-12-28); **P42.5** the client's "Pay now" and "I paid" is live (2026-12-29); **P42.6** income and statistics is done (2026-12-29, awaiting merge); next is P42.7, the WhatsApp reminder.
- **Just shipped (2026-12-29):** [Epic 43](archive/mvp-4/epic-43-client-status-export.md) training status export (P43.1): athletes, and coaches for their clients, copy or download a JSON of what's being trained and how it's going, to paste into an AI chat. Confirmed on Android; the installed app on iPhone is left to test.
- **Next:** [P32.3](epics/epic-32-light-mode.md) light mode visual QA.
- **Before inviting coaches:** the manual dry run on real phones and the backups decision (P19.1 and P28.3 were confirmed 2026-12-24); see the [free beta launch checklist](beta-launch-checklist.md).
- **Last verified (2026-12-29):** `npm test` passes 175 files / 1478 tests; `npm run test:integration` passes 37 files / 100 tests and `npm run test:db` passes 37 files / 977 pgTAP checks against the local stack.

## Open epics
| Epic | Title | MVP | Status | What's left |
| :--- | :--- | :--- | :--- | :--- |
| 26 | [Exercise Demonstrations](epics/epic-26-exercise-demonstrations.md) | MVP 3 | In Progress (2/3) | P26.3: demos for the rest of the catalog, in batches (97 / 826) |
| 28 | [Security & Launch Readiness](epics/epic-28-security-launch-readiness.md) | MVP 4 | Parked (2/3) | P28.2: Google publishing, waits for the public launch |
| 32 | [Light Mode](epics/epic-32-light-mode.md) | MVP 4 | In Progress (2/3) | P32.3: light mode visual QA |
| 36 | [Training Centers](epics/epic-36-training-centers.md) | MVP 5 | In Progress (9/10) | P36.7b: gym logo (needs Supabase Storage), waits until a gym asks |
| 41 | [Easier Plan Import](epics/epic-41-easier-plan-import.md) | MVP 4 | In Progress (1/2) | P41.2: "Open in ChatGPT / Claude", later |
| 42 | [Client Payments (coaches)](epics/epic-42-client-payments.md) | MVP 4 | In Progress (6/7) | P42.7: WhatsApp reminder |

## MVPs
| MVP | Scope | Status | Stories | Details |
| :--- | :--- | :--- | :--- | :--- |
| MVP | Athlete core: library, sessions, history, auth | Done | 35 / 35 | [archive/mvp-0/mvp-0-athlete-core.md](archive/mvp-0/mvp-0-athlete-core.md) |
| Security | RLS hardening before cross-user sharing | Done | 5 / 5 | [archive/cross-cutting/epic-sec-security-hardening.md](archive/cross-cutting/epic-sec-security-hardening.md) |
| MVP 1 | Progress, offline sync, AI import, RPE | Done | 13 / 13 (Epics 11 and 12 cancelled) | [archive/mvp-1/mvp-1-progress-offline-import.md](archive/mvp-1/mvp-1-progress-offline-import.md) |
| MVP 2 | Trainer side | Done | 15 / 15 | Epics 16–20 |
| Test infra | Local Supabase, integration + RLS tests, CI migration deploys | Done | 4 / 4 | [archive/cross-cutting/epic-test-infrastructure.md](archive/cross-cutting/epic-test-infrastructure.md) |
| MVP 3 | Polish, native feel, custom exercises, richer logging, plan import, Spanish, exercise demos | In Progress | 26 / 27 (P26.3 left) | Epics 21–27 |
| MVP 4 | Reptor 2.0: launch readiness, admin, coaching workflow, workout flexibility, profile, light mode, beta, coach access, Cloudflare, org chart, install hint, easier import, client payments, training status export | In Progress | 44 / 48 | Epics 28–35, 37–43 |
| MVP 5 | Organisations: training centers (gyms) with shared members, plans and templates | In Progress | 9 / 10 | Epic 36 |

## Done epics
| Epic | Title | MVP | Status | File |
| :--- | :--- | :--- | :--- | :--- |
| 1–8, 10 | Setup, domain, stores, library, session, history, auth | MVP | Done | [archive/mvp-0/mvp-0-athlete-core.md](archive/mvp-0/mvp-0-athlete-core.md) |
| SEC | Security hardening (leaked-password check deferred, Pro-only) | Security | Done | [archive/cross-cutting/epic-sec-security-hardening.md](archive/cross-cutting/epic-sec-security-hardening.md) |
| TEST | Test Infrastructure & Safe Deploys | Cross-cutting | Done (4/4) | [archive/cross-cutting/epic-test-infrastructure.md](archive/cross-cutting/epic-test-infrastructure.md) |
| 9 | Progress Tracking UI | MVP 1 | Done | [archive/mvp-1/mvp-1-progress-offline-import.md](archive/mvp-1/mvp-1-progress-offline-import.md) |
| 11 | Custom Exercises | MVP 1 | Superseded by Epic 23 | [archive/mvp-1/mvp-1-progress-offline-import.md](archive/mvp-1/mvp-1-progress-offline-import.md#cancelled--not-needed-right-now) |
| 12 | AI Progress Analysis (Gemini) | MVP 1 | Cancelled, parked | [archive/mvp-1/mvp-1-progress-offline-import.md](archive/mvp-1/mvp-1-progress-offline-import.md#cancelled--not-needed-right-now) |
| 13 | Offline Sync & Queue | MVP 1 | Done | [archive/mvp-1/mvp-1-progress-offline-import.md](archive/mvp-1/mvp-1-progress-offline-import.md) |
| 14 | AI-Assisted JSON Import | MVP 1 | Done | [archive/mvp-1/mvp-1-progress-offline-import.md](archive/mvp-1/mvp-1-progress-offline-import.md) |
| 15 | RPE, Rep Ranges, Previous Performance | MVP 1 | Done | [archive/mvp-1/mvp-1-progress-offline-import.md](archive/mvp-1/mvp-1-progress-offline-import.md) |
| 16 | Profiles, Multi-Trainer Foundation & Responsive Shell | MVP 2 | Done (3/3) | [archive/mvp-2/epic-16-profiles-trainer-foundation.md](archive/mvp-2/epic-16-profiles-trainer-foundation.md) |
| 17 | Client Roster & Onboarding | MVP 2 | Done (3/3) | [archive/mvp-2/epic-17-client-roster-onboarding.md](archive/mvp-2/epic-17-client-roster-onboarding.md) |
| 18 | Client Plan & Routine Management | MVP 2 | Done (4/4) | [archive/mvp-2/epic-18-client-plan-routine-management.md](archive/mvp-2/epic-18-client-plan-routine-management.md) |
| 19 | Client Progress & Workout Monitoring | MVP 2 | Done (3/3) | [archive/mvp-2/epic-19-client-progress-monitoring.md](archive/mvp-2/epic-19-client-progress-monitoring.md) |
| 20 | Coaching Notes & Session Feedback | MVP 2 | Done (2/2) | [archive/mvp-2/epic-20-coaching-notes-feedback.md](archive/mvp-2/epic-20-coaching-notes-feedback.md) |
| 21 | Quick Fixes & Polish | MVP 3 | Done (7/7) | [archive/mvp-3/epic-21-quick-fixes-polish.md](archive/mvp-3/epic-21-quick-fixes-polish.md) |
| 22 | Native App Feel (install prompt, instant navigation) | MVP 3 | Done (2/2) | [archive/mvp-3/epic-22-native-app-feel.md](archive/mvp-3/epic-22-native-app-feel.md) |
| 23 | Custom Exercises (reopens Epic 11; coach + current clients) | MVP 3 | Done (2/2) | [archive/mvp-3/epic-23-custom-exercises.md](archive/mvp-3/epic-23-custom-exercises.md) |
| 24 | Richer Workout Logging | MVP 3 | Done (7/7) | [archive/mvp-3/epic-24-richer-workout-logging.md](archive/mvp-3/epic-24-richer-workout-logging.md) |
| 25 | Spanish Language | MVP 3 | Done (2/2) | [archive/mvp-3/epic-25-spanish-language.md](archive/mvp-3/epic-25-spanish-language.md) |
| 27 | Import Any Coach's Plan (prompt kit, custom exercises at import, timed sets, prefill) | MVP 3 | Done (4/4) | [archive/mvp-3/epic-27-import-any-plan.md](archive/mvp-3/epic-27-import-any-plan.md) |
| 29 | Workout Flexibility (edit live workout, last note, superset colors, delete workout) | MVP 4 | Done (5/5) | [archive/mvp-4/epic-29-workout-flexibility.md](archive/mvp-4/epic-29-workout-flexibility.md) |
| 30 | Coaching Workflow (hide co-coach plans, pending feedback) | MVP 4 | Done (2/2) | [archive/mvp-4/epic-30-coaching-workflow.md](archive/mvp-4/epic-30-coaching-workflow.md) |
| 31 | Profile & Mode Switching (Profile page, athlete/coach switch) | MVP 4 | Done (2/2) | [archive/mvp-4/epic-31-profile-mode-switching.md](archive/mvp-4/epic-31-profile-mode-switching.md) |
| 33 | Admin Mode (coaches, their clients, payment status, revoke & block) | MVP 4 | Done (5/5) | [archive/mvp-4/epic-33-admin-mode.md](archive/mvp-4/epic-33-admin-mode.md) |
| 34 | Beta Readiness (Google-first sign-in, privacy page, contact link, crash screen, logo in the title bars) | MVP 4 | Done (5/5) | [archive/mvp-4/epic-34-beta-readiness.md](archive/mvp-4/epic-34-beta-readiness.md) |
| 35 | Coach Access (Trainer Mode locked; request & approve, coach invite links) | MVP 4 | Done (2/2) | [archive/mvp-4/epic-35-coach-access.md](archive/mvp-4/epic-35-coach-access.md) |
| 37 | Custom Domain & Cloudflare Hosting (reptor.app on Cloudflare, the old Vercel address redirects) | MVP 4 | Done (3/3, P37.3 cancelled) | [archive/mvp-4/epic-37-cloudflare-custom-domain.md](archive/mvp-4/epic-37-cloudflare-custom-domain.md) |
| 38 | Coach Outreach Readiness (open in the real browser from Instagram, Spanish exercise names) | MVP 4 | Done (2/2) | [archive/mvp-4/epic-38-coach-outreach.md](archive/mvp-4/epic-38-coach-outreach.md) |
| 39 | Admin Org Chart (every link in one tree; unlink any link; revoke and block from the chart) | MVP 4 | Done (4/4) | [archive/mvp-4/epic-39-admin-org-chart.md](archive/mvp-4/epic-39-admin-org-chart.md) |
| 40 | Install Hint & In-App Notices (one place for banners, install hint on every home page, clear steps for every browser) | MVP 4 | Done (3/3) | [archive/mvp-4/epic-40-install-notices.md](archive/mvp-4/epic-40-install-notices.md) |
| 43 | Training Status Export (athletes, and coaches for their clients, copy or download a JSON for an AI chat) | MVP 4 | Done (1/1) | [archive/mvp-4/epic-43-client-status-export.md](archive/mvp-4/epic-43-client-status-export.md) |

## Known follow-ups (not scheduled)
- Leaked-password protection (needs Supabase Pro).
- Transactional invite emails (trainers share links today).
- Lazy-load `/progress` if the 500KB chunk warning starts to matter.
- Client can remove their logged history from an ex-coach ("Unlink and remove my history"). Since P18.4, the coach keeps it visible by default.
- A coach "Pay" button with a Mercado Pago link (after Epic 37).
- ~~Revisit whether a coach should see co-coaches' plans for a shared client~~ **Decided 2026-12-11: hide them.** Shipped in P30.1 (ADR 43).
- ~~`SupabaseWorkoutSessionRepository.save` rolled back an already-saved workout on a failed offline re-sync.~~ **Fixed 2026-12-16:** it only rolls back a new upload; proven in `resync.int.test.ts`.

## Changes outside the epics
- **2026-12-17:** the app updates itself (ADR 53): it checks for a new version on every return to the foreground and every 30 minutes, applies it right after launch or on the next screen change (never mid-workout), and shows a "new version ready · Update" bar meanwhile. Profile, the crash screen and every WhatsApp support message show the app version (`2026.12.17 · a1b2c3d`).
- **2026-12-17:** the mode switch (Athlete | Trainer | each gym) is a compact dropdown showing the current mode, and the Beta tag left the title bars. The beta is still shown on the sign-in page and in the Profile footer.
- **2026-12-12 (fix):** the CI unit-test step piped `npm test` into `tee` without `pipefail`, so a failing unit test still passed the **Test** check (PR #39 merged that way). The step now sets `pipefail`.
- **2026-12-10 (fix):** on phones the bottom nav bar covered the bottom of every modal sheet. The nav bars are now z-40 under the z-50 overlays, and `src/presentation/__tests__/layering.test.ts` guards the rule.
- **2026-12-07 (fix):** invite links opened on a phone without the app showed "page not found" (no SPA rewrite on Vercel; see ADR 23).

## Delivery principles and past priorities
**MVP 2 delivery principles:**
1. Trainers are regular users: no role lock, and a trainer can have their own trainer.
2. N:M trainers per client, with a trainer badge on every plan or routine a trainer authored.
3. Trainer routes use a wide responsive `TrainerLayout`. Athlete routes stay mobile-first.
4. Each phase leaves the app working, tested and deployable.

**Agreed orders (history):** MVP 3 ran 21 → 22 → 20 → 23 → 24 → 27 → 25 and 26 (2026-12-05, updated 2026-12-09). The Reptor 2.0 notes raised on 2026-12-11 all became stories in Epics 28–33, prioritised as: P28.3 phone check (done 2026-12-24) and P28.2 Google publishing before going public; P28.1, P30.1 and Epic 33 admin mode (all done); then P30.2, Epic 29, Epic 31 (done), Epic 32 light mode (P32.3 left) and Epic 26 demos. Since then the order has been agreed story by story (Epics 34–41, 2026-12-16 to 2026-12-23).
