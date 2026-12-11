# Epic 31 — Profile & Mode Switching

MVP 4 (Reptor 2.0) · Status: **Not Started** · [Roadmap](../roadmap.md)

## Epic Goal
Profile becomes a proper place in the app, and moving between athlete and coach mode is quick and obvious. Both live in the same spot today, the profile pop-up.

## Definition of Done
- Every story's acceptance criteria are checked below.

## Stories
- [ ] **P31.1 — Profile as its own page**
- [ ] **P31.2 — Smoother switch between athlete and coach mode** (minor)

---

### P31.1 — Profile as its own page
**Scope:** `ProfileMenu` is a pop-up today, holding account, language, text size, install, My trainers, Trainer Mode and sign out. Move it to a `/profile` route in `AppLayout`, reached from the bottom nav, with the same sections laid out as a page. Trainer Mode gets a link to it too. This also gives later settings, like the theme toggle (Epic 32), a home.
#### Acceptance Criteria
- [ ] Profile opens as a full page with every current option working. Back navigation returns to where the user was.

### P31.2 — Smoother switch between athlete and coach mode
**Scope:** a minor polish, raised 2026-12-11. Make switching from athlete to coach mode and back a single, visible action from both shells: the bottom nav or Profile page on the athlete side, the sidebar on the trainer side. Land on a sensible screen each way (coach → clients, athlete → routines or the last athlete page) and make the current mode obvious. Do it after P31.1, so the switch has a stable place on the Profile page.
#### Acceptance Criteria
- [ ] From either mode, a coach can switch to the other in one tap and land on that mode's home. The current mode is always clear.
