# Epic 25 — Spanish Language

MVP 3 · Status: **Not Started** · [Roadmap](../roadmap.md)

## Epic Goal
The whole app is available in Spanish, with a language switch.

## Definition of Done
- Every story's acceptance criteria are checked below.
- No hard-coded user-facing strings left in `src/presentation`; tests run against the default language.

## Stories
- [ ] **P25.1 — Translation setup and language switch**
- [ ] **P25.2 — Translate every screen**

---

### P25.1 — Translation setup and language switch
**Scope:** choose an i18n approach (a small typed dictionary or a library such as i18next), detect the browser language with a manual switch in the profile, persist the choice, and format dates/numbers per locale. Exercise names already have `name_es`/`name_en`: show the right one per language.
#### Acceptance Criteria
- [ ] Switching to Spanish changes the language of a first migrated screen and exercise names, and survives a reload.

### P25.2 — Translate every screen
**Scope:** move all athlete and trainer strings to the dictionaries and translate them, including errors, empty states, the AI import prompt and the PWA manifest/install texts.
#### Acceptance Criteria
- [ ] Every screen reads naturally in Spanish; no English leftovers in a full walkthrough.
