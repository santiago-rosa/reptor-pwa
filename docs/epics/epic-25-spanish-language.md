# Epic 25 — Spanish Language

MVP 3 · Status: **In Progress** (1/2) · [Roadmap](../roadmap.md)

## Epic Goal
The whole app is available in Spanish, with a language switch.

## Definition of Done
- Every story's acceptance criteria are checked below.
- No hard-coded user-facing strings left in `src/presentation`; tests run against the default language.

## Stories
- [x] **P25.1 — Translation setup and language switch**
- [ ] **P25.2 — Translate every screen**

---

### P25.1 — Translation setup and language switch
**Scope:** choose an i18n approach (a small typed dictionary or a library such as i18next), detect the browser language with a manual switch in the profile, persist the choice, and format dates/numbers per locale. Exercise names already have `name_es`/`name_en`: show the right one per language.
#### Acceptance Criteria
- [x] Switching to Spanish changes the language of a first migrated screen and exercise names, and survives a reload.

#### Implementation notes (2026-12-10)
- **Approach (ADR 41):** a typed dictionary, no library. `src/presentation/i18n/`: `languages.ts` (`en`/`es`, `detectLanguage`, Intl locale tags), `languageStore.ts` (per-device choice in localStorage, `reptor:language`; null = follow the browser), `dictionaries/en.ts` + `es.ts` (`es` typed `Dictionary`, so `tsc` catches missing keys), `useT.ts` (`useT`, `useLanguage`, `useExerciseName`, `useDocumentLanguage`), `format.ts` (`formatNumber` / `formatDate`), `exerciseName.ts`.
- **Switch:** `LanguageSwitch` (English / Español, each in its own language) in the profile menu. `<html lang>` follows the language (`App.tsx`).
- **First migrated screens:** the profile menu, the athlete bottom nav and the trainer sidebar / mobile nav. The profile menu's trainer and install sections, and every other screen, are P25.2.
- **Exercise names:** the routine and session queries embed `name_es`; `exerciseNameEs` is carried on routine/session exercises, the device workout (`StartSession`, in-workout add) and the routine draft. Shown in Spanish on routine cards, the builder, the workout, history (list and detail), save-as-routine, the picker (Spanish first, English underneath, groups sorted by the shown name) and the Progress exercise list. Custom exercises keep their own name. Import review screens still show the main name (P25.2).
- **Tests:** `i18n/__tests__/i18n.test.ts` (detection, persistence + reload, fallback names, Intl formats, dictionary parity), `__tests__/spanish.test.tsx` (switch → Spanish nav/menu + saved, `<html lang>`, Spanish names in workout, routine card, picker, Progress), repository mapping tests, and the `spanishNames.int.test.ts` flow (coach routine → client workout → coach view, catalog vs custom). `src/test/setup.ts` resets the language after each test, so suites run in English.
- **Left for P25.2:** muscle-group labels in the picker are still the catalog's bilingual "Pecho / Chest"; existing `toLocaleString` / `toLocaleDateString` calls move to `format.ts` as their screens are translated.

### P25.2 — Translate every screen
**Scope:** move all athlete and trainer strings to the dictionaries and translate them, including errors, empty states, the AI import prompt and the PWA manifest/install texts.
#### Acceptance Criteria
- [ ] Every screen reads naturally in Spanish; no English leftovers in a full walkthrough.
