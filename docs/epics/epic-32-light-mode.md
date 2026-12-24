# Epic 32 — Light Mode

MVP 4 (Reptor 2.0) · Status: **In Progress** (2/3) · [Roadmap](../roadmap.md)

## Epic Goal
Users can choose a light theme, or follow their phone's setting, without the dark theme changing at all.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Dark mode looks exactly as it does today.

## Stories
- [x] **P32.1 — Semantic color tokens** (groundwork, no visible change)
- [x] **P32.2 — Light palette and the theme choice**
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
- [x] The user can switch to light mode or follow the system, and the choice survives a reload with no dark flash.

**Implementation notes (2026-12-16):** the light values are in `:root[data-theme='light']` (`src/index.css`): a gray-100 canvas, white cards, gray-200/300 lines, gray-900 text, and `tint` set to black so `bg-tint/10` darkens. The `ThemeSwitch` (Dark / Light / System, EN/ES) sits under the language switch on the Profile page. The choice is `displayPrefsStore.theme`, which defaults to **Dark** until P32.3 is done, and unknown stored values fall back to Dark. The inline `#theme-boot` script in `index.html` sets `data-theme` and the status-bar `theme-color` before the bundle loads, and always sets a theme, even when the stored prefs are corrupt (a case the test caught). `useTheme()` in `App` follows the choice and, with System, the phone live. Tests: `theme.test.ts` (resolution, light values for every token, canvas = status-bar color, and the real boot script across 14 stored/system combinations), `useTheme.test.tsx`, `ThemeSwitch.test.tsx`, and store persistence. Checked in headless Chrome against the local stack: in both themes the boot script set the theme before React ran. Seen there for P32.3: accent text and tints (blue-400, red-300, avatar) are too faint on white. See ADR 48.
**Review fix (2026-12-16):** coach notes were unreadable in light mode: pale amber text on an amber wash. Every pale amber text (`text-amber-100…400`, 30 uses: coach notes, warm-up sets, the RPE badge, edited markers, import warnings, admin and pending badges) now uses `warning` text tokens (`warning`, `-soft`, `-strong`, `-vivid`, plus `bg-warning-deep`). Their dark values are exactly the old ambers, checked in the compiled CSS, and their light values are amber-700…900. `colorTokens.test.ts` now also bans pale amber text. P32.3 should give blue, red and emerald text the same treatment (e.g. the light-mode Discard button and blue links).

### P32.3 — Light mode visual QA
**Scope:** go through every screen in light mode, athlete and trainer. Recharts colors, superset colors (P29.3), set-type, RPE and status colors, the trainer badge, modals and overlays. Check WCAG AA contrast and fix what fails.
#### Acceptance Criteria
- [ ] Every screen is readable in light mode (AA contrast), including charts and colored badges.
