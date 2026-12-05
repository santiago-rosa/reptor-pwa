# Reptor PWA — Roadmap

High-level status of MVPs and epics. Story-level tracking lives in each epic file. Statuses: `Not Started`, `In Progress`, `Blocked`, `Done`.

**Current focus:** MVP 2 resumes with [Epic 19](epics/epic-19-client-progress-monitoring.md), P19.2 and P19.3 done; **P19.1** closes with a manual check of the client Progress tab, then [Epic 20](epics/epic-20-coaching-notes-feedback.md). [Epic TEST](epics/epic-test-infrastructure.md) is done; its last criterion is proven by the first story that ships a migration, then it moves to the archive.
**Last verified (2026-12-05):** `npm test` passes 76 files / 458 tests; `npm run test:integration` passes 7 files / 27 tests and `npm run test:db` passes 6 files / 144 pgTAP checks against the local stack.

## MVPs
| MVP | Scope | Status | Stories | Details |
| :--- | :--- | :--- | :--- | :--- |
| MVP | Athlete core: library, sessions, history, auth | Done | 35 / 35 | [archive/mvp-0-athlete-core.md](archive/mvp-0-athlete-core.md) |
| Security | RLS hardening before cross-user sharing | Done | 5 / 5 | [archive/epic-sec-security-hardening.md](archive/epic-sec-security-hardening.md) |
| MVP 1 | Progress, offline sync, AI import, RPE | Done | 13 / 13 (Epics 11 and 12 cancelled) | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| MVP 2 | Trainer side | In Progress | 12 / 15 | epics 16–20 below |
| Test infra | Local Supabase, integration + RLS tests, CI migration deploys | Done | 4 / 4 | [epics/epic-test-infrastructure.md](epics/epic-test-infrastructure.md) |

## Epics
| Epic | Title | MVP | Status | File |
| :--- | :--- | :--- | :--- | :--- |
| 1–8, 10 | Setup, domain, stores, library, session, history, auth | MVP | Done | [archive/mvp-0-athlete-core.md](archive/mvp-0-athlete-core.md) |
| SEC | Security hardening (leaked-password check deferred, Pro-only) | Security | Done | [archive/epic-sec-security-hardening.md](archive/epic-sec-security-hardening.md) |
| 9 | Progress Tracking UI | MVP 1 | Done | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| 11 | Custom Exercises | MVP 1 | Not Started (cancelled, parked) | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md#cancelled--not-needed-right-now) |
| 12 | AI Progress Analysis (Gemini) | MVP 1 | Not Started (cancelled, parked) | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md#cancelled--not-needed-right-now) |
| 13 | Offline Sync & Queue | MVP 1 | Done | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| 14 | AI-Assisted JSON Import | MVP 1 | Done | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| 15 | RPE, Rep Ranges, Previous Performance | MVP 1 | Done | [archive/mvp-1-progress-offline-import.md](archive/mvp-1-progress-offline-import.md) |
| 16 | Profiles, Multi-Trainer Foundation & Responsive Shell | MVP 2 | Done (3/3) | [archive/epic-16-profiles-trainer-foundation.md](archive/epic-16-profiles-trainer-foundation.md) |
| 17 | Client Roster & Onboarding | MVP 2 | Done (3/3) | [archive/epic-17-client-roster-onboarding.md](archive/epic-17-client-roster-onboarding.md) |
| 18 | Client Plan & Routine Management | MVP 2 | Done (4/4) | [archive/epic-18-client-plan-routine-management.md](archive/epic-18-client-plan-routine-management.md) |
| 19 | Client Progress & Workout Monitoring | MVP 2 | In Progress (2/3; P19.1 needs a manual check) | [epics/epic-19-client-progress-monitoring.md](epics/epic-19-client-progress-monitoring.md) |
| TEST | Test Infrastructure & Safe Deploys | Cross-cutting | Done (4/4) | [epics/epic-test-infrastructure.md](epics/epic-test-infrastructure.md) |
| 20 | Coaching Notes & Session Feedback | MVP 2 | Not Started (0/2) | [epics/epic-20-coaching-notes-feedback.md](epics/epic-20-coaching-notes-feedback.md) |

## MVP 2 delivery principles
1. Trainers are regular users: no role lock, and a trainer can have their own trainer.
2. N:M trainers per client, with a trainer badge on every plan or routine a trainer authored.
3. Trainer routes use a wide responsive `TrainerLayout`. Athlete routes stay mobile-first.
4. Phases ship in order (16 → 17 → 18 → 19 → 20), and each phase leaves the app working, tested and deployable.

## Known follow-ups (not scheduled)
- Leaked-password protection (needs Supabase Pro).
- Transactional invite emails (trainers share links today).
- Lazy-load `/progress` if the 500KB chunk warning starts to matter.
- Revisit whether a coach should see co-coaches' plans for a shared client (read-only today, author shown as "Another trainer"). Coach IP vs. training-load coordination. Options: hide them, or a client setting. Raised 2026-12-04.
- Client can remove their logged history from an ex-coach ("Unlink and remove my history"). Since P18.4, the coach keeps it visible by default.
