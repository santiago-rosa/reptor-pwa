# Epic 40 — Install Hint & In-App Notices

MVP 4 (Reptor 2.0) · Status: **Done** (3/3) · [Roadmap](../../roadmap.md)

## Epic Goal
Everyone who signs in learns, on their home screen, how to install Reptor on the device and browser they're using, in steps simple enough for someone who has never installed a web app. The app's own banners share one place on screen, so they never stack.

Agreed 2026-12-23. P22.1 (Epic 22) already detects the browser, offers one-tap install on Chromium and lists written steps elsewhere. What it gets wrong: the banner only shows on athlete pages and only after a finished workout on that device, so coaches and new users never see it. Some browsers get no steps at all (Android Chrome without the one-tap prompt, desktop Chrome/Edge, desktop Firefox), and the iOS steps don't say where the button is.

## Decisions (product owner, 2026-12-23)
1. **Device notices only.** This epic covers banners the app shows on its own. Admin announcements (a DB table, targeting, a composer) and an inbox/bell are a later epic.
2. **Written steps with the browser's own icons, no screenshots or clips.** For example, iPhone Safari: "Tap the Share button (square with an arrow pointing up) at the bottom of the screen → Add to Home Screen". Screenshots and clips go stale with every browser redesign.
3. **Anyone who signs in sees the hint on their home page**, in every mode, with no finished workout needed.

## Rules
1. **Never inside the installed app** (`display-mode: standalone`, iOS `navigator.standalone`), and never once this device has installed it.
2. **"Not now" is respected.** The hint stays away for 14 days (as P22.1), and Profile always offers it, with no snooze.
3. **Never during a workout.** No hint on `/session`, and it never covers the resume-workout banner.
4. **Steps use the browser's real labels**, in the app language (EN/ES), with the icon drawn inline next to the label.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Checked by hand on real devices: iPhone Safari, iPhone Chrome, Android Chrome, desktop Chrome, Mac Safari (part of P40.3's manual test plan).

## Stories
- [x] **P40.1 — One place for the app's banners**
- [x] **P40.2 — The install hint on every home page**
- [x] **P40.3 — Clear steps for every browser**

---

### P40.1 — One place for the app's banners
**Scope:** today each banner places itself: `AppUpdateBar` is fixed at the top from `App.tsx`, while `InstallBanner`, the offline/sync bar and the resume-workout banner are inline in `AppLayout` only. Add a small notice system that both `AppLayout` and `WorkspaceLayout` render:
- A pure `selectNotice()` (in `presentation/utils`, plain inputs) that picks the single notice to show from a fixed priority order: **update ready → install hint** (the offline bar and resume-workout banner stay as they are, since they show state and aren't dismissible notices).
- Each notice declares whether it may show (on which routes or modes) and how dismissal works (none for update; a 14-day snooze for install).
- A `<NoticeSlot>` component rendered at the top of the content area in both shells.
- No visible change on its own: the update bar and install banner look and behave as today.
#### Acceptance Criteria
- [x] When an update is ready and the install hint is due, only the update shows; the install hint comes back once the update is applied.
- [x] The update bar works as today in every layout (athlete, trainer, gym, admin), including applying on navigation and never mid-workout (ADR 53).
- [x] `selectNotice()` is unit-tested for priority, the routes each notice may show on, and snooze.
#### Implementation notes (2026-12-23)
- `utils/notices.ts`: `selectNotice({ shell, updateReady, installDue })` returns the single `NoticeId` to show (`'update' | 'install'`, `NOTICE_PRIORITY` highest first) or null. Each notice's rule is one entry in `MAY_SHOW`; for now the install hint may show only in the `'athlete'` shell, as in P22.1.
- `components/NoticeSlot.tsx` is rendered at the top of the content in `AppLayout` (`athlete`), `WorkspaceLayout` (`workspace`: trainer and gym) and `AdminLayout` (`admin`). It replaces the inline `InstallBanner` in `AppLayout`.
- **Changed from the plan:** `AppUpdateBar` stays global in `App.tsx`, floating at the top, because it must also show on public pages (sign-in) that have no shell. Since the update is the top priority, the slot only needs to know it is waiting so it can hold lower notices back. Nothing about the update bar changed.
- **Snooze** stays in each notice's own rule: the install hint's 14-day "Not now" is `shouldShowInstallBanner` (tested in `installPlatform.test.ts`), passed in as `installDue`; the update has no dismissal.
- Visible change: the install banner now hides while a new version is waiting.
- Tests: `notices.test.ts` (priority, shells), and in `InstallBanner.test.tsx` the banner steps aside for a waiting update and stays out of the workspace shell.

### P40.2 — The install hint on every home page
**Scope:** show the install card on each mode's home page: athlete `/routines`, trainer `/trainer/clients`, gym `…/overview`, admin `/admin`. Show it to anyone signed in whose browser can install, with no finished-workout requirement. Remove `hasFinishedWorkout` from the gate. Devices that already store the flag must still load their saved state (it lives in localStorage). Keep the 14-day "Not now" and the Profile entry. Dismissing it in one mode hides it in every mode on that device.
#### Acceptance Criteria
- [x] A brand-new account on a phone browser sees the hint on its home page right after signing in.
- [x] A coach on desktop Chrome sees it on the trainer clients page, and a gym coach on the gym overview.
- [x] It doesn't show on other pages, during a workout, in the installed app, or within 14 days of "Not now".
- [x] It is unchanged in Profile.
#### Implementation notes (2026-12-23)
- `utils/notices.ts`: the install rule is now `installDue && isHomePath(pathname)`. `isHomePath` matches `/routines`, `/trainer/clients`, `/gyms/<id>/overview` and `/admin` (a trailing slash is fine). `NoticeInputs` takes `pathname` instead of a shell, and `NoticeSlot` reads it with `useLocation()`, so the three layouts render a plain `<NoticeSlot />`.
- The finished-workout gate is gone: `hasFinishedWorkout` and `markWorkoutFinished()` were removed from `installPromptStore`, `shouldShowInstallBanner` and `WorkoutSessionPage`. A device that stored the old flag still loads its snooze and install state; the extra key is ignored.
- "Not now" is one device-wide timestamp, so dismissing it in any mode hides it in all of them.
- The banner is capped at `max-w-lg`, so the Install button doesn't stretch across a desktop workspace; the athlete app is narrower than that anyway.
- ADR 25 updated.
- Tests: `notices.test.ts` (`isHomePath`, home pages only), `installPromptStore.test.ts` (old stored state), and `InstallBanner.test.tsx` (home page with no workout, not on History, trainer and gym homes only, "Not now" across modes). The `WorkoutSessionPage` tests for the removed flag are gone.

### P40.3 — Clear steps for every browser
**Scope:** rewrite the steps for people who have never installed an app from a browser, and cover the browsers that get nothing today.
- **Every step says where to look** ("at the bottom of the screen", "top right, next to the address bar") and names the icon in words as well as drawing it ("Share button: square with an arrow pointing up").
- **Larger, numbered steps**, with each icon drawn at text size or bigger and in the accent color.
- **New cases in `detectInstallPlatform`:**
  - Android Chrome, Samsung Internet and Edge when no one-tap prompt fired: ⋮ → **Add to Home screen** / **Install app**.
  - Desktop Chrome/Edge without the prompt: the install icon at the right end of the address bar, or ⋮ → **Cast, save and share** → **Install page as app**.
  - Desktop Firefox: say it can't install apps and suggest Chrome, Edge or Safari, instead of showing nothing.
- **The iPhone/iPad warning:** one line under the steps saying the home-screen app asks you to sign in once more. If workouts are still waiting to sync, the card asks you to sync first (iOS keeps Safari's storage apart from the home-screen app's).
- New icons drawn as inline SVG next to the existing `ShareIcon`, `AddIcon` and `MenuIcon`: the vertical ⋮, the address-bar install icon and the Mac Dock. EN and ES strings side by side.
#### Acceptance Criteria
- [x] On iPhone Safari the steps read, in order: tap Share (with the icon) at the bottom of the screen, scroll down and tap Add to Home Screen (with the icon), then tap Add.
- [x] Android Chrome without the one-tap prompt, desktop Chrome/Edge without it, and desktop Firefox each get their own text; none gets an empty card.
- [x] On iPhone/iPad the card warns about signing in again, and asks to sync first when workouts are waiting.
- [x] `installPlatform.test.ts` covers each new user agent, and the step text exists in both languages.
#### Implementation notes (2026-12-23)
- **New platforms** in `detectInstallPlatform`: `'android-chrome'` (Chrome, Edge… on Android without the prompt: ⋮ top right → Install app / Add to Home screen), `'samsung'` (Samsung Internet: ≡ bottom right → Add page to → Home screen), `'desktop-chromium'` (Chrome/Edge on Windows, Mac, Linux, ChromeOS: the address-bar install icon, or ⋮ → Cast, save and share → Install page as app; Edge's path too) and `'desktop-firefox'` (Windows/Mac/Linux Firefox: can't install, so the card says so and suggests Chrome, Edge or Safari; `CANNOT_INSTALL`). Android in-app browsers (`; wv)`, Instagram, Facebook, TikTok, Line) and desktop Opera stay `null`. The one-tap `'prompt'` still wins whenever Chromium offers it.
- **Known trade-off:** Chromium also holds its prompt back when the app is already installed, which is why P22.1 showed nothing there. A device that installed before P22.1 (whose installs aren't remembered) and opens Reptor in a Chrome tab sees the steps once, until "Not now". Installs since P22.1 are remembered through `appinstalled`.
- **Steps:** every platform has three numbered steps (filled blue circles, `text-sm`), each saying where to look, and each icon named in words next to its drawing ("the Share button (a square with an arrow pointing up)"). Icons are 20 px; new ones: `{lines}` (Samsung's ≡) and `{install}` (a screen with a down arrow). `InstallInstructions` renders `**bold**` labels and `{icon}` tokens through one `RichText`.
- **iPhone/iPad** (`isIosPlatform`): a line under the steps says the home-screen app starts fresh and asks to sign in once more. When workouts are waiting to sync, an amber row says how many and offers **Sync now** (`offlineQueueStore.syncPending`), because those workouts would stay in the browser.
- The same card appears in the banner and in Profile.
- Tests: `installPlatform.test.ts` (Samsung, Android Edge, Windows/ChromeOS Chrome and Edge, Mac/Windows Firefox, an Android webview, Instagram, Opera), `InstallBanner.test.tsx` (iPhone order, where to look and icons, iPhone Chrome, the sign-in note, the sync row, Android Chrome, desktop Chrome, desktop Firefox), and `spanish.test.tsx` (every platform has its text in both languages, with the same number of steps).
