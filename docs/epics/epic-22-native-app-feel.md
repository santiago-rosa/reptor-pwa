# Epic 22 — Native App Feel

MVP 3 · Status: **Not Started** · [Roadmap](../roadmap.md) · [Architecture](../architecture.md#offline--sync)

## Epic Goal
Reptor should feel like an installed app: users are guided to install it, and switching screens is instant.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Offline behaviour is unchanged or better; no regression in the offline queue.

## Stories
- [ ] **P22.1 — Install prompt for each browser**
- [ ] **P22.2 — Instant navigation (cache first, refresh in the background)**

---

### P22.1 — Install prompt for each browser
**Scope:** the app is already an installable PWA (`vite-plugin-pwa` manifest), but nothing tells users how to install it.
- Chrome/Edge (Android and desktop): capture `beforeinstallprompt` and offer a one-tap "Install Reptor" button.
- Safari (iPhone/iPad) and Firefox: show short "Share → Add to Home Screen" (or menu) instructions with the right icons.
- Never shown when already installed (`display-mode: standalone`). Shown at a good moment (e.g. after the first finished workout), dismissible, and not shown again for a while.
#### Acceptance Criteria
- [ ] On Chrome Android the user can install from the in-app prompt; on iOS Safari they see clear instructions.
- [ ] The prompt never shows inside the installed app and respects "Not now".

### P22.2 — Instant navigation (cache first, refresh in the background)
**Cause (found 2026-12-05):** routines, plans and history are cached on the device (Zustand `persist`), but `RoutineLibraryPage` and `WorkoutHistoryPage` force a full refetch on every visit, which feels like a reload.
**Scope:** render the cached data immediately and refresh quietly. Refetch on mount only when the cache is stale (e.g. older than a few minutes), plus on window focus, reconnect and after the user's own writes. No spinner or flash when cached data exists. Trainer-changed data (assigned plans) must still appear promptly.
#### Acceptance Criteria
- [ ] Switching between Routines and History shows content instantly, with no loading state, when data is cached.
- [ ] Changes made elsewhere (e.g. a coach assigns a plan) appear after a focus or reconnect, or within the staleness window.
