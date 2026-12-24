# Epic 25 — Spanish Language

MVP 3 · Status: **Done** (2/2) · [Roadmap](../../roadmap.md)

## Epic Goal
The whole app is available in Spanish, with a language switch.

## Definition of Done
- Every story's acceptance criteria are checked below.
- No hard-coded user-facing strings left in `src/presentation`; tests run against the default language.

## Stories
- [x] **P25.1 — Translation setup and language switch**
- [x] **P25.2 — Translate every screen**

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
- [x] Every screen reads naturally in Spanish; no English leftovers in a full walkthrough.

#### Implementation notes (2026-12-10)
- **Dictionaries by area (ADR 41, 42):** `i18n/messages/<area>.ts` holds both languages side by side (`es` typed against `en`): shared (units, set types, RPE, feelings, roster, author labels), errors, auth + shell, routines, builder, exercises (picker, muscle groups, equipment), workout, history (detail, edit, review, progress), coaching (my trainers, invites, join, badges, install), trainer, import. `dictionaries/en.ts` / `es.ts` compose them; `dictionaries/index.ts` exports `DICTIONARIES` and `currentDictionary()` for code outside React.
- **Utils stay plain:** formatters and option lists take an optional `language` (default `'en'`, so older callers and tests are unchanged): `formatReps`/`formatTarget`, `setTypeOptions`, `rpeOptions`, `feelingOptions`, `textSizes`, `rosterTabs`, `clientDetailTabs`, `formatLastWorkout`/`formatWorkoutCount`/`formatVolume`, `authorOf`, `trainerLabel`, `trainerBadgeLabel`, `clientDisplayName`, `formatSessionDate`. Dates and numbers go through `Intl` (`format.ts`); `toLocaleString()` calls are gone.
- **Errors (ADR 42):** user-reachable domain validation throws `AppError` (`src/domain/errors.ts`: code + params, English message unchanged). `errorText` / `useErrorText` show it in the user's language, map known server and Supabase Auth messages (invites, "Invalid login credentials"...) and the browser's network failure to plain words, and wrap anything else ("Algo salió mal. Inténtalo de nuevo. (detalle)"). Programmer errors stay plain `Error`s. The login page shows a readable message instead of the raw error JSON.
- **Import:** the parser, the AI hint check and the import blockers also return coded `Issue`s next to their English strings; `issueText` renders them with their place in the JSON ("Piernas → Ejercicio n.º 1: ..."). The prompt kit's text for the coach and the skill file's how-to-load header are translated; the prompt body stays English for the AI (ADR 42).
- **Picker:** muscle-group headings come from the slug ("Pecho" / "Chest") instead of the catalog's bilingual "Pecho / Chest"; equipment is translated.
- **Install & manifest:** install steps use the browser's own Spanish labels (`**bold**` / `{icon}` markers rendered by `InstallInstructions`). The manifest is one file for every user, so it's now language-neutral: name "Reptor", bilingual description. The tab title follows the app language.
- **Guard:** `src/presentation/__tests__/noHardcodedStrings.test.ts` scans every component, page and layout for English in JSX text, text attributes and sentence-like literals (escape hatch: `// i18n-ignore`). Spanish screens and error translation are covered in `__tests__/spanish.test.tsx`.
- **Fixed on the way:** the offline check would have treated "Failed to fetch routines: …" store errors as "you're offline"; it now matches only the browser's own network-failure text.
