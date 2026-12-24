# Reptor PWA — Roadmap

High-level status of MVPs and epics. Story-level tracking lives in each epic file. Statuses: `Not Started`, `In Progress`, `Blocked`, `Done`.

**Beta launch:** [Epic 34](archive/epic-34-beta-readiness.md) beta readiness is done (5/5) once P34.4 and P34.5 (logo in the title bars) are merged; what's left before inviting coaches is the manual dry run on real phones and the backups decision; see the [free beta launch checklist](beta-launch-checklist.md) (2026-12-16): email sign-up, forgot password, privacy page and a feedback link come before inviting coaches.
**Now:** [Epic 35](archive/epic-35-coach-access.md) coach access is done (2/2): **P35.2** coach invite links is live (2026-12-23). The admin creates a single-use link (14 days, a private note on who it's for) in the admin overview and pastes it in a DM; whoever opens it signed in turns Trainer Mode on with one tap and lands in Trainer Mode (ADR 57). Before it: [Epic 38](archive/epic-38-coach-outreach.md) coach outreach readiness is done and live (P38.1 open in the real browser, P38.2 Spanish names for the last 7 catalog exercises). P35.2 is live since 2026-12-23. **[Epic 39](archive/epic-39-admin-org-chart.md) admin org chart** (agreed 2026-12-23, before other features): one admin screen with every link (gyms → owner, coaches, members; personal coaches → clients; athletes with no coach), where the admin can cut any link after a confirmation naming both sides. **P39.1** org chart data, **P39.2** the org chart page (`/admin/org-chart`, an expandable tree with badges and search) and **P39.3** unlinking (any coach ↔ client, gym coach, gym member or pending invite, after a confirmation naming both sides; owners offer Change owner) are live. **P39.4** is live (2026-12-23): each person's "⋯" menu in the chart also revokes or restores Trainer Mode and blocks or unblocks the account (never an admin), reusing P33.5's actions; taking access away asks first. Epic 39 is done (4/4). **[Epic 40](archive/epic-40-install-notices.md) install hint & in-app notices** (agreed 2026-12-23): anyone who signs in sees how to install Reptor on their home page, with simple per-browser steps and icons, and the app's banners share one slot (**P40.1** one place for banners and **P40.2** the hint on every home page are live; **P40.3** clear steps for every browser is live, 2026-12-23: numbered steps that say where to look, new steps for Android Chrome, Samsung Internet and desktop Chrome/Edge, a note for desktop Firefox, and the iPhone sign-in-again and sync-first warnings). Epic 40 is done (3/3). **P37.4** stop deploying to Vercel is live (2026-12-23), which closes [Epic 37](archive/epic-37-cloudflare-custom-domain.md). **[Epic 41](epics/epic-41-easier-plan-import.md) easier plan import** (agreed 2026-12-23): **P41.1** is live (2026-12-23): the coach pastes the plan's text in the import modal and copies one prompt that carries it, and the prompt's rules were reviewed against the import (RPE/RIR, pyramids, to failure, warm-ups). P41.2 "Open in ChatGPT / Claude" comes later. **P26.3** more exercise demos is in progress: batch 3 (2026-12-24, awaiting merge) adds 10 demos with physics checks and fixes 17 of the live ones, published as `v2` (97 / 826 catalog exercises). Next: P32.3 light mode visual QA.
**Before:** [Epic 37](archive/epic-37-cloudflare-custom-domain.md) custom domain & Cloudflare hosting (decided 2026-12-18): **reptor.app** is registered on Cloudflare, because charging coaches needs a host whose free plan allows commercial use (Vercel Hobby doesn't). **P37.1** Cloudflare hosting is live and reptor.app works with Google sign-in; **P37.2** reptor.app is the only address is live: the app deploys only to Cloudflare and the old Vercel address redirects. The "we moved" banner (P37.3) was cancelled (no clients yet). **P37.4** stops redeploying Vercel (done 2026-12-23): the epic is done. A coach "Pay" button with a Mercado Pago link comes after the epic.
**Next:** [Epic 36](epics/epic-36-training-centers.md) training centers (MVP 5, agreed 2026-12-16): gyms as organisations with a shared pool of members, plans and templates for their coaches; rules and database design are in the epic. **P36.1** gym foundation is live (only the admin creates gyms and links their owners) **P36.2** joining and leaving is live, **P36.3** the gym environment is live, **P36.4** gym plans (database and member page) is live, **P36.5a** gym templates in the database is live, **P36.5b** the gym's Templates page is live, **P36.6** workouts and feedback is live, and **P36.7a** the gym dashboard is live: an Overview for every coach (counts, needs feedback, members going quiet, recent activity) as the gym's home, and owner-only Settings (rename, action log). P36.7 was split (2026-12-18): **P36.7b** the gym logo needs Supabase Storage and waits until a gym asks for it. P35.2 coach invite links waits for P36.2.
**Current focus:** MVP 4 (Reptor 2.0). [Epic 35](archive/epic-35-coach-access.md) coach access is done (2/2): **P35.1** request & approve is live and **P35.2** coach invite links is live. [Epic 32](epics/epic-32-light-mode.md) light mode is in progress: P32.1 color tokens is live and **P32.2** light palette + Dark / Light / System choice is live (Dark stays the default); next is P32.3, light mode visual QA. [Epic 31](archive/epic-31-profile-mode-switching.md) profile & mode switching is done (2/2). [Epic 29](archive/epic-29-workout-flexibility.md) workout flexibility is done (4/4). [Epic 33](archive/epic-33-admin-mode.md) admin mode is done (5/5): P33.1–P33.4 are live and **P33.5** revoke Trainer Mode / block accounts is live. P28.1 is done (push protection; key rotation decided against). [Epic 30](archive/epic-30-coaching-workflow.md) coaching workflow is done; P28.2 Google sign-in is parked until the public launch (sign-in already works for any Google account). See the [priority order](#mvp-4-priority-order-agreed-2026-12-11). [Epic 26](epics/epic-26-exercise-demonstrations.md) exercise demos (2/3): **P26.1** is live (ADR 56): 49 demos rendered from one fixed 3D doll (`tools/exercise-demos/`) cover 80 of the 826 catalog exercises, served from `media.reptor.app` (Cloudflare R2). **P26.2** is live (2026-12-22): a play button in the picker and on the workout card opens the looping demo, which the service worker caches after the first view. **P26.3**, demos for the rest of the catalog in batches, is open. [Epic 25](archive/epic-25-spanish-language.md) Spanish (2/2), [Epic 27](archive/epic-27-import-any-plan.md) import any coach's plan (4/4), [Epic 24](archive/epic-24-richer-workout-logging.md) richer workout logging (7/7), [Epic 23](archive/epic-23-custom-exercises.md) custom exercises (2/2), [Epic 20](archive/epic-20-coaching-notes-feedback.md) coaching notes & feedback (2/2), [Epic 21](archive/epic-21-quick-fixes-polish.md) quick fixes (7/7) and [Epic 22](archive/epic-22-native-app-feel.md) native app feel (2/2) are done. MVP 2 closes once **P19.1** passes its manual check of the client Progress tab.
**Changed 2026-12-17 (outside the epics):** the app now updates itself (ADR 53): it checks for a new version on every return to the foreground and every 30 minutes, applies it right after launch or on the next screen change (never mid-workout), and shows a "new version ready · Update" bar meanwhile. Profile, the crash screen and every WhatsApp support message show the app version (`2026.12.17 · a1b2c3d`).
**Changed 2026-12-17 (outside the epics):** the mode switch (Athlete | Trainer | each gym) is now a compact dropdown showing the current mode, and the Beta tag left the title bars, because with gyms the two crowded out the app's name. The beta is still shown on the sign-in page and in the Profile footer.
**Fixed 2026-12-07 (outside the epics):** invite links opened on a phone without the app showed "page not found". Vercel had no SPA rewrite; see ADR 23.
**Fixed 2026-12-10 (outside the epics):** on phones the bottom nav bar covered the bottom of every modal sheet, hiding e.g. the AI import's Save button. Both nav bars and the modals were at z-50, and the nav is drawn later. The nav bars are now z-40, and `src/presentation/__tests__/layering.test.ts` guards the rule (overlays ≥ z-50, nav bars at z-40).
**Agreed order (2026-12-05, updated 2026-12-09):** 21 quick fixes → 22 native feel → 20 coaching notes & feedback → 23 custom exercises → 24 richer logging → **27 import any coach's plan** → 25 Spanish and 26 exercise demos closer to launch.
**Last verified (2026-12-23):** `npm test` passes 164 files / 1348 tests; `npm run test:integration` passes 36 files / 92 tests and `npm run test:db` passes 33 files / 823 pgTAP checks against the local stack.
**Fixed 2026-12-12 (outside the epics):** the CI unit-test step piped `npm test` into `tee` without `pipefail`, so a failing unit test still passed the **Test** check (PR #39 merged that way). The step now sets `pipefail`.

## MVPs
| MVP | Scope | Status | Stories | Details |
| :--- | :--- | :--- | :--- | :--- |
| MVP | Athlete core: library, sessions, history, auth | Done | 35 / 35 | [archive/mvp-0-athlete-core.md](archive/mvp-0-athlete-core.md) |
| Security | RLS hardening before cross-user sharing | Done | 5 / 5 | [archive/epic-sec-security-hardening.md](archive/epic-sec-security-hardening.md) |
| MVP 1 | Progress, offline sync, AI import, RPE | Done | 13 / 13 (Epics 11 and 12 cancelled) | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| MVP 2 | Trainer side | In Progress | 14 / 15 | epics 16–20 below |
| Test infra | Local Supabase, integration + RLS tests, CI migration deploys | Done | 4 / 4 | [archive/epic-test-infrastructure.md](archive/epic-test-infrastructure.md) |
| MVP 3 | Polish, native feel, custom exercises, richer logging, plan import, Spanish, exercise demos | In Progress | 26 / 27 (P26.3 left) | epics 21–27 below |
| MVP 4 | Reptor 2.0: security & launch readiness, admin mode, coaching workflow, workout flexibility, profile & mode switching, light mode, beta readiness, coach access, custom domain & Cloudflare, admin org chart, install hint & notices, easier plan import | In Progress | 36 / 40 | epics 28–35, 37–41 below |
| MVP 5 | Organisations: training centers (gyms) with shared members, plans and templates | In Progress | 9 / 10 | epic 36 below |

## Epics
| Epic | Title | MVP | Status | File |
| :--- | :--- | :--- | :--- | :--- |
| 1–8, 10 | Setup, domain, stores, library, session, history, auth | MVP | Done | [archive/mvp-0-athlete-core.md](archive/mvp-0-athlete-core.md) |
| SEC | Security hardening (leaked-password check deferred, Pro-only) | Security | Done | [archive/epic-sec-security-hardening.md](archive/epic-sec-security-hardening.md) |
| 9 | Progress Tracking UI | MVP 1 | Done | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| 11 | Custom Exercises | MVP 1 | Superseded by Epic 23 | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md#cancelled--not-needed-right-now) |
| 12 | AI Progress Analysis (Gemini) | MVP 1 | Not Started (cancelled, parked) | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md#cancelled--not-needed-right-now) |
| 13 | Offline Sync & Queue | MVP 1 | Done | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| 14 | AI-Assisted JSON Import | MVP 1 | Done | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| 15 | RPE, Rep Ranges, Previous Performance | MVP 1 | Done | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| 16 | Profiles, Multi-Trainer Foundation & Responsive Shell | MVP 2 | Done (3/3) | [archive/epic-16-profiles-trainer-foundation.md](archive/epic-16-profiles-trainer-foundation.md) |
| 17 | Client Roster & Onboarding | MVP 2 | Done (3/3) | [archive/epic-17-client-roster-onboarding.md](archive/epic-17-client-roster-onboarding.md) |
| 18 | Client Plan & Routine Management | MVP 2 | Done (4/4) | [archive/epic-18-client-plan-routine-management.md](archive/epic-18-client-plan-routine-management.md) |
| 19 | Client Progress & Workout Monitoring | MVP 2 | In Progress (2/3; P19.1 needs a manual check) | [epics/epic-19-client-progress-monitoring.md](epics/epic-19-client-progress-monitoring.md) |
| TEST | Test Infrastructure & Safe Deploys | Cross-cutting | Done (4/4) | [archive/epic-test-infrastructure.md](archive/epic-test-infrastructure.md) |
| 20 | Coaching Notes & Session Feedback | MVP 2 | Done (2/2) | [archive/epic-20-coaching-notes-feedback.md](archive/epic-20-coaching-notes-feedback.md) |
| 21 | Quick Fixes & Polish | MVP 3 | Done (7/7) | [archive/epic-21-quick-fixes-polish.md](archive/epic-21-quick-fixes-polish.md) |
| 22 | Native App Feel (install prompt, instant navigation) | MVP 3 | Done (2/2) | [archive/epic-22-native-app-feel.md](archive/epic-22-native-app-feel.md) |
| 23 | Custom Exercises (reopens Epic 11; coach + current clients) | MVP 3 | Done (2/2) | [archive/epic-23-custom-exercises.md](archive/epic-23-custom-exercises.md) |
| 24 | Richer Workout Logging | MVP 3 | Done (7/7) | [archive/epic-24-richer-workout-logging.md](archive/epic-24-richer-workout-logging.md) |
| 25 | Spanish Language | MVP 3 | Done (2/2) | [archive/epic-25-spanish-language.md](archive/epic-25-spanish-language.md) |
| 26 | Exercise Demonstrations (GIFs) | MVP 3 | In progress (2/3): P26.2 done 2026-12-22; P26.3 the rest of the catalog (batch 3: 97 / 826) | [epics/epic-26-exercise-demonstrations.md](epics/epic-26-exercise-demonstrations.md) |
| 27 | Import Any Coach's Plan (prompt kit, custom exercises at import, timed sets, prefill) | MVP 3 | Done (4/4) | [archive/epic-27-import-any-plan.md](archive/epic-27-import-any-plan.md) |
| 28 | Security & Launch Readiness (retire leaked publishable key, Google sign-in for all, import button check) | MVP 4 | In Progress (1/3; P28.2 parked until launch) | [epics/epic-28-security-launch-readiness.md](epics/epic-28-security-launch-readiness.md) |
| 29 | Workout Flexibility (edit live workout, last note, superset colors, delete workout) | MVP 4 | Done (5/5) | [archive/epic-29-workout-flexibility.md](archive/epic-29-workout-flexibility.md) |
| 30 | Coaching Workflow (hide co-coach plans, pending feedback) | MVP 4 | Done (2/2) | [archive/epic-30-coaching-workflow.md](archive/epic-30-coaching-workflow.md) |
| 31 | Profile & Mode Switching (Profile page, athlete/coach switch) | MVP 4 | Done (2/2) | [archive/epic-31-profile-mode-switching.md](archive/epic-31-profile-mode-switching.md) |
| 32 | Light Mode (color tokens, light palette + choice, visual QA) | MVP 4 | In Progress (2/3) | [epics/epic-32-light-mode.md](epics/epic-32-light-mode.md) |
| 33 | Admin Mode (coaches, their clients, payment status, revoke & block) | MVP 4 | Done (5/5) | [archive/epic-33-admin-mode.md](archive/epic-33-admin-mode.md) |
| 34 | Beta Readiness (Google-first sign-in, privacy page, contact link, crash screen, logo in the title bars) | MVP 4 | Done (5/5) | [archive/epic-34-beta-readiness.md](archive/epic-34-beta-readiness.md) |
| 35 | Coach Access (Trainer Mode locked; request & approve, coach invite links) | MVP 4 | Done (2/2) | [archive/epic-35-coach-access.md](archive/epic-35-coach-access.md) |
| 36 | Training Centers (gyms as organisations, shared member pool, gym templates, owner dashboard) | MVP 5 | In Progress (9/10) | [epics/epic-36-training-centers.md](epics/epic-36-training-centers.md) |
| 37 | Custom Domain & Cloudflare Hosting (reptor.app on Cloudflare, the old Vercel address redirects) | MVP 4 | Done (3/3, P37.3 cancelled) | [archive/epic-37-cloudflare-custom-domain.md](archive/epic-37-cloudflare-custom-domain.md) |
| 38 | Coach Outreach Readiness (open in the real browser from Instagram, Spanish exercise names) | MVP 4 | Done (2/2) | [archive/epic-38-coach-outreach.md](archive/epic-38-coach-outreach.md) |
| 39 | Admin Org Chart (every link in one tree; unlink any link; revoke and block from the chart) | MVP 4 | Done (4/4) | [archive/epic-39-admin-org-chart.md](archive/epic-39-admin-org-chart.md) |
| 40 | Install Hint & In-App Notices (one place for banners, install hint on every home page, clear steps for every browser) | MVP 4 | Done (3/3) | [archive/epic-40-install-notices.md](archive/epic-40-install-notices.md) |
| 41 | Easier Plan Import (paste the plan, copy one prompt; open the chat later) | MVP 4 | In Progress (1/2) | [epics/epic-41-easier-plan-import.md](epics/epic-41-easier-plan-import.md) |

## MVP 2 delivery principles
1. Trainers are regular users: no role lock, and a trainer can have their own trainer.
2. N:M trainers per client, with a trainer badge on every plan or routine a trainer authored.
3. Trainer routes use a wide responsive `TrainerLayout`. Athlete routes stay mobile-first.
4. Phases ship in order (16 → 17 → 18 → 19 → 20), and each phase leaves the app working, tested and deployable.

## Known follow-ups (not scheduled)
- Leaked-password protection (needs Supabase Pro).
- Transactional invite emails (trainers share links today).
- Lazy-load `/progress` if the 500KB chunk warning starts to matter.
- ~~Revisit whether a coach should see co-coaches' plans for a shared client~~ **Decided 2026-12-11: hide them.** Shipped in P30.1 (ADR 43).
- ~~`SupabaseWorkoutSessionRepository.save` deletes the whole workout when a later step (exercises or sets) fails. That's right for a brand-new upload, but an offline *re-sync* of a workout that's already saved would lose it the same way. Only undo when the workout didn't exist before. Found during P24.5 (edits don't use this path).~~ **Fixed 2026-12-16:** `save` checks whether the workout already exists and only rolls back a new upload. If it can't tell, it keeps the data. Proven against the real database in `resync.int.test.ts`, which fails on the old code.
- Client can remove their logged history from an ex-coach ("Unlink and remove my history"). Since P18.4, the coach keeps it visible by default.

## Reptor 2.0 notes (raised 2026-12-11)
Every note is now a story in Epics 28–33.
- Remove/replace exercises in an ongoing workout → P29.1
- Light mode → Epic 32 (its own epic: color tokens first)
- Improve the athlete/coach mode switch (minor) → P31.2
- Profile as its own page → P31.1
- Hide other coaches' plans from a client's trainer → P30.1 (done 2026-12-11)
- Pending feedback from clients' recent workouts → P30.2 (done 2026-12-11)
- Remove logged workouts → P29.4
- See my previous exercise note in the next session → P29.2
- A color per superset → P29.3
- Google sign-in for more users → P28.2 (parked: already works for any Google account; publishing waits for the domain and privacy page)
- Rotate the Supabase credentials exposed on GitHub → P28.1 (scan 2026-12-11: only the public publishable key leaked, so low risk)
- Bug: import JSON on a phone hides Save routine → P28.3 (probably fixed 2026-12-10; Santiago to check)
- Admin mode to oversee coaches, clients and payments before going public → Epic 33

## MVP 4 priority order (agreed 2026-12-11)
**Before going public (Instagram etc.):**
1. **P28.3** check the import Save button on a phone (Santiago)
2. **P28.2** publish the Google consent screen + `/privacy` and `/terms` (parked until launch; sign-in already works)
3. ~~**P28.1** retire the leaked publishable key + push protection~~ (done 2026-12-14: push protection proven; key rotation decided against, the key is public by design)
4. ~~**P30.1** hide other coaches' plans~~ (done 2026-12-11)
5. **Epic 33** admin mode: P33.1 → P33.4 (P33.5 suspend can follow right after launch)

**After launch, by user value:**
6. ~~**P30.2** pending feedback for coaches~~ (done 2026-12-11, ahead of Epic 33 to help land the first customers)
7. ~~**Epic 29** workout flexibility (P29.1 → P29.4)~~ (done 2026-12-15)
8. ~~**Epic 31** Profile page, then the mode switch~~ (done 2026-12-15)
9. **Epic 32** light mode (P32.1 tokens and P32.2 theme choice done 2026-12-16)
10. Epic 26 exercise demos (parked)
