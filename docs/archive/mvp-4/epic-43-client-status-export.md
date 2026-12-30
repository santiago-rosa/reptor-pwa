# Epic 43 — Training Status Export

MVP 4 (Reptor 2.0) · Status: **Done** (1/1), live 2026-12-29 · [Roadmap](../../roadmap.md)

## Epic Goal
Anyone can take their training status out of Reptor as JSON: what they're training now (plans, routines, exercises) and how it's going (activity, progress per exercise, logged workouts). Coaches can do the same for a client. It's normally pasted into an AI chat, so the file explains itself. Agreed 2026-12-29.

## Rules
- **Only what the viewer already sees.** The file is built on the device from loaded data, so RLS has already decided what's in it. No new query, table or RPC. A coach's file has only their own plans and the client's; an archived client's has only the history the coach can still read.
- **Leaves out** emails, payments, internal ids and coaches' names. It includes the athlete's name, their notes and coach feedback; the sheet says so.
- **A stable format:** `format: "reptor.athlete-status"`, `version: 1`. Keys are in English and exercise names in the app's language. A change that would break a reader raises `version`.
- **Same numbers as the app:** finished workouts only; warm-ups and sets not completed don't count toward progress or volume; timed sets add no volume.
- **Routine exercises use the plan import's field names** (`exerciseName`, `sets`, `repsMin`, `repsMax`, `durationSeconds`, `superset`, `notes`).
- **Small:** fields with nothing in them are left out, and Copy uses no indentation.

## Story
- [x] **P43.1 — Export a training status** (2026-12-29)
  - An **Export** button on the athlete's History page and in the coach's client page header (visible on every tab) opens a sheet: 4 weeks, 12 weeks (default) or all history, then **Copy for an AI chat** or **Download file** (`reptor-<name>-<date>.json`).
  - **Acceptance criteria:**
    - [x] The file has every plan and routine the viewer sees, plus activity, progress and workouts for the chosen period.
    - [x] It works with no plans or no workouts, and for an archived client. Copy and Download wait until everything has loaded, and a failed load shows an error with Retry.
    - [x] Athletes can export offline from the cached data, including workouts not synced yet.
    - [x] No emails, ids or coaches' names in the file (unit tests).
    - [x] If the browser refuses to copy, the sheet says to download instead.
    - [x] English and Spanish text; the privacy page says that athletes and their coaches can export.
    - [ ] Manual: Copy and Download in the installed app on Android and iPhone (Android confirmed 2026-12-29; iPhone not tested yet).
  - **Notes:** `buildStatusExport` (domain, pure) and `StatusExportSheet`, shared by both pages. Reptor has no "active plan", so each routine carries `lastDone` (whole history) and `timesDoneInPeriod`. The best workout is the heaviest, then most reps at that weight, then longest, which also ranks bodyweight and timed work. `workoutsPerWeek` counts from the first workout when that's later than the period's start. Days are local, not UTC. The `about` field tells the AI how to read it. `downloadTextFile` moved out of `ImportRoutineModal` into a shared util. No database change (ADR 61).

## Out of scope for now
- Gym owners or staff exporting a member's status (the sheet takes plain data, so it can be reused), importing the file back, CSV or PDF, and exporting several clients at once.
