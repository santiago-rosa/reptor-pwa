# Epic 32 — Light Mode

MVP 4 (Reptor 2.0) · Status: **In Progress** (1/3) · [Roadmap](../roadmap.md)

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
- [x] The app looks the same in dark mode, and new code can't add raw gray classes.

**Implementation notes (2026-12-16):** Tokens are in `tailwind.config.js`, scoped per utility, with dark values in `src/index.css` `:root` as RGB channels (ADR 47). A codemod replaced every raw gray class, 65 distinct classes across 75 files, mapping each utility and shade to one token. It also changed `text-white` to `text-fg` and `bg-white/N` to `bg-tint/N`, except where the same string sets a solid accent background: those 56 buttons and chips keep `text-white`. The codemod changed one class per line, swapping old for new. The old and new compiled CSS were compared for every replaced class, with the variables substituted: all 65 are identical. `src/presentation/__tests__/colorTokens.test.ts` fails on raw neutral palette classes, and was proven against a planted `hover:bg-gray-800`. Left for P32.2/P32.3: light values, the accent colors, the Recharts hex colors in `ProgressChart.tsx`, and the PWA `theme_color` (`#030712`).

### P32.2 — Light palette and the theme choice
**Scope:** add a light value for every token and a Dark / Light / System choice on the Profile page (P31.1). The choice is saved on the device (`displayPrefsStore`) and applied by an inline script before first paint, so there's no flash. The PWA `theme_color` and the iOS status bar follow the theme.
#### Acceptance Criteria
- [ ] The user can switch to light mode or follow the system, and the choice survives a reload with no dark flash.

### P32.3 — Light mode visual QA
**Scope:** go through every screen in light mode, athlete and trainer. Recharts colors, superset colors (P29.3), set-type, RPE and status colors, the trainer badge, modals and overlays. Check WCAG AA contrast and fix what fails.
#### Acceptance Criteria
- [ ] Every screen is readable in light mode (AA contrast), including charts and colored badges.
