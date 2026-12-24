# Epic 31 — Profile & Mode Switching

MVP 4 (Reptor 2.0) · Status: **Done** (2/2) · [Roadmap](../../roadmap.md)

## Epic Goal
Profile becomes a proper place in the app, and moving between athlete and coach mode is quick and obvious. Both live in the same spot today, the profile pop-up.

## Definition of Done
- Every story's acceptance criteria are checked below.

## Stories
- [x] **P31.1 — Profile as its own page**
- [x] **P31.2 — Smoother switch between athlete and coach mode** (minor)

---

### P31.1 — Profile as its own page
**Scope:** `ProfileMenu` is a pop-up today, holding account, language, text size, install, My trainers, Trainer Mode and sign out. Move it to a `/profile` route in `AppLayout`, reached from the bottom nav, with the same sections laid out as a page. Trainer Mode gets a link to it too. This also gives later settings, like the theme toggle (Epic 32), a home.
#### Acceptance Criteria
- [x] Profile opens as a full page with every current option working. Back navigation returns to where the user was.

**Implementation notes (2026-12-15):** UI only, no schema change.
- **Page:** `ProfileMenu` (a pop-up) became `pages/ProfilePage.tsx` at `/profile` in `AppLayout`. It has the same options laid out as cards:
  - account (avatar, name, email);
  - Coaching: Switch to Trainer Mode, or Become a Trainer with its loading and error states, plus "Open admin mode" for admins;
  - Language; My trainers (its card hides itself while empty, `empty:hidden`); Install (always available until installed); Sign out.
- **Text size:** it was never in the pop-up. It lives on the workout screen, so it stays there.
- **Admin check:** the admin access check (P33.1) now runs when the page opens, still once per session.
- **Back:** the page's own back arrow (an installed iPhone app has no browser back) goes back with `navigate(-1)`, or to `/routines` when the page was opened directly (`location.key === 'default'`). Browser and OS back work naturally because it's a route.
- **Bottom nav:** the Profile tab is a `NavLink` to `/profile`, highlighted when active.
- **Trainer Mode:** the sidebar's account block and the mobile header avatar link to `/profile` ("Open your profile"). Sign out stays in the sidebar too.
- **Strings:** unused pop-up strings (`dialogLabel`, `closeLabel`) are removed; `pageTitle`, `coaching`, `trainerModeOn` and `openProfile` are added (EN/ES).
- **Tests:** `ProfilePage.test.tsx` replaces the pop-up tests (tab link, page content, back both ways, become/switch trainer, errors, language, sign out, admin entry and when it asks). The install-entry tests now render the page. There's a trainer layout test for the profile links, and the Spanish test switches language on the page.

### P31.2 — Smoother switch between athlete and coach mode
**Scope:** a minor polish, raised 2026-12-11. Make switching from athlete to coach mode and back a single, visible action from both shells: the bottom nav or Profile page on the athlete side, the sidebar on the trainer side. Land on a sensible screen each way (coach → clients, athlete → routines or the last athlete page) and make the current mode obvious. Do it after P31.1, so the switch has a stable place on the Profile page.
#### Acceptance Criteria
- [x] From either mode, a coach can switch to the other in one tap and land on that mode's home. The current mode is always clear.

**Implementation notes (2026-12-15):** UI only.
- **The switch:** `components/ModeSwitch.tsx` is a two-option segmented control (Athlete | Trainer), with the current mode highlighted (`aria-current="page"`) in a `nav` labelled "Mode". One tap on the other option switches.
- **Where it shows:**
  - Trainer side: at the top of the desktop sidebar and in the mobile header, replacing the "Trainer" badge. The sidebar's "Switch to Athlete Mode" link and the mobile nav's "Athlete" tab are gone (the switch replaces them), so the mobile nav is Clients and Templates.
  - Athlete side: at the top of every `AppLayout` page, only for accounts with Trainer Mode on, so non-coaches see nothing new. Profile keeps its "Switch to Trainer Mode" button.
- **Where it lands:** Trainer → `/trainer/clients`. Athlete → the last athlete page visited (`utils/modeMemory.ts`):
  - only Routines, History or Progress (including detail pages); never Profile, invite links or the workout screen;
  - kept per browser tab in sessionStorage, so it survives a reload;
  - cleared on sign-out in `resetUserStores()`;
  - falls back to `/routines`.
- **Strings:** `nav.modeSwitch` is added; the unused `nav.switchToAthlete` is removed.
- **Tests:** mode memory, the AppLayout switch (shown to coaches only, one tap to Clients, remembers the page but not Profile) and the trainer layout (switch in the sidebar and header, mobile nav without Athlete, one tap back to the remembered page).
