# Epic 32 — Light Mode

MVP 4 (Reptor 2.0) · Status: **Not Started** · [Roadmap](../roadmap.md)

## Epic Goal
Users can choose a light theme, or follow their phone's setting, without the dark theme changing at all.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Dark mode looks exactly as it does today.

## Stories
- [ ] **P32.1 — Semantic color tokens** (groundwork, no visible change)
- [ ] **P32.2 — Light palette and the theme choice**
- [ ] **P32.3 — Light mode visual QA: charts, status colors, contrast**

---

### P32.1 — Semantic color tokens
**Scope:** colors are hardcoded today, with about 750 `gray-*` utility uses, 54 `bg-gray-950` and `#030712`. Define CSS-variable tokens (surface, surface-raised, border, text, text-muted, accent, danger, success, warning…) in the Tailwind config and replace the raw classes with them, one area at a time and in several commits. It's a mechanical refactor with no visual change, plus a guard test that fails on new raw `gray-*` classes, like `noHardcodedStrings.test.ts`.
#### Acceptance Criteria
- [ ] The app looks the same in dark mode, and new code can't add raw gray classes.

### P32.2 — Light palette and the theme choice
**Scope:** add a light value for every token and a Dark / Light / System choice on the Profile page (P31.1). The choice is saved on the device (`displayPrefsStore`) and applied by an inline script before first paint, so there's no flash. The PWA `theme_color` and the iOS status bar follow the theme.
#### Acceptance Criteria
- [ ] The user can switch to light mode or follow the system, and the choice survives a reload with no dark flash.

### P32.3 — Light mode visual QA
**Scope:** go through every screen in light mode, athlete and trainer. Recharts colors, superset colors (P29.3), set-type, RPE and status colors, the trainer badge, modals and overlays. Check WCAG AA contrast and fix what fails.
#### Acceptance Criteria
- [ ] Every screen is readable in light mode (AA contrast), including charts and colored badges.
