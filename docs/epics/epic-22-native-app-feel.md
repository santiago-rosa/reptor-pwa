# Epic 22 — Native App Feel

MVP 3 · Status: **In Progress (1/2)** · [Roadmap](../roadmap.md) · [Architecture](../architecture.md#offline--sync)

## Epic Goal
Reptor should feel like an installed app: users are guided to install it, and switching screens is instant.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Offline behaviour is unchanged or better; no regression in the offline queue.

## Stories
- [x] **P22.1 — Install prompt for each browser**
- [ ] **P22.2 — Instant navigation (cache first, refresh in the background)**

---

### P22.1 — Install prompt for each browser
**Scope:** the app is already an installable PWA (`vite-plugin-pwa` manifest), but nothing tells users how to install it.
- Chrome/Edge (Android and desktop): capture `beforeinstallprompt` and offer a one-tap "Install Reptor" button.
- Safari (iPhone/iPad) and Firefox: show short "Share → Add to Home Screen" (or menu) instructions with the right icons.
- Never shown when already installed (`display-mode: standalone`). Shown at a good moment (e.g. after the first finished workout), dismissible, and not shown again for a while.
#### Acceptance Criteria
- [x] On Chrome Android the user can install from the in-app prompt; on iOS Safari they see clear instructions.
- [x] The prompt never shows inside the installed app and respects "Not now".
#### Implementation notes (2026-12-07)
- `main.tsx` calls `listenForInstallPrompt()` before React mounts, so Chromium's `beforeinstallprompt` is never missed. The event is held in memory by `installPromptStore`, and `appinstalled` marks the device as installed.
- `utils/installPlatform.ts` (pure, tested with real user agents): `'prompt'` when Chromium offered the event; on iPhone/iPad (iPadOS posing as a Mac included) `'ios-safari'` (⋯ or Share → scroll → Add to Home Screen, keep *Open as Web App* on: iOS 26 hides Share behind ⋯), `'ios-chrome'` (`CriOS`: Share in the address bar, or ⋯ → Share) and `'ios'` for other iOS browsers (generic steps); `'firefox-android'`; `'mac-safari'` (File → Add to Dock); `null` otherwise (e.g. desktop Firefox), so nothing is shown. `isRunningStandalone` checks `display-mode: standalone` and iOS `navigator.standalone`.
- When it shows: the banner (`InstallBanner`, at the top of the athlete pages in `AppLayout`) appears once this device has finished a workout (`markWorkoutFinished()` after a successful finish). "Not now", or cancelling Chrome's dialog, snoozes it for 14 days. It never shows when standalone or installed.
- The profile menu always offers the same card (no snooze) before install, so users can install whenever they like.
- Device state (`reptor:install-prompt`: finished-workout flag, snooze time, installed) persists in localStorage and survives sign-out (ADR 25). A new `beforeinstallprompt` clears `installed`, because Chromium only fires it when the app isn't installed.
- `safeLocalStorage` was moved into its own module and is shared with `displayPrefsStore`.
- Tests: `installPlatform.test.ts`, `installPromptStore.test.ts`, `InstallBanner.test.tsx` (banner and profile entry), and the finish-flag cases in `WorkoutSessionPage.test.tsx`.

### P22.2 — Instant navigation (cache first, refresh in the background)
**Cause (found 2026-12-05):** routines, plans and history are cached on the device (Zustand `persist`), but `RoutineLibraryPage` and `WorkoutHistoryPage` force a full refetch on every visit, which feels like a reload.
**Scope:** render the cached data immediately and refresh quietly. Refetch on mount only when the cache is stale (e.g. older than a few minutes), plus on window focus, reconnect and after the user's own writes. No spinner or flash when cached data exists. Trainer-changed data (assigned plans) must still appear promptly.
#### Acceptance Criteria
- [ ] Switching between Routines and History shows content instantly, with no loading state, when data is cached.
- [ ] Changes made elsewhere (e.g. a coach assigns a plan) appear after a focus or reconnect, or within the staleness window.
