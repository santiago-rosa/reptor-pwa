# Epic 41 — Easier Plan Import

MVP 4 (Reptor 2.0) · Status: **In Progress** (1/2) · [Roadmap](../roadmap.md)

## Epic Goal
Shorten the coach's way from "a plan in any format" to "routines in Reptor". Today (Epic 27) the coach copies our prompt into their own AI, adds the plan there, and pastes the JSON back. Agreed 2026-12-23: the coach pastes the plan's text in the app first, so the prompt carries it and one paste into a new chat is enough.

## Rules
- Text only for now. A PDF or a photo still works the old way: leave the box empty and attach the file in the chat.
- The plan text is never saved. It goes only into the clipboard.
- The prompt stays in step with `ParseWorkoutImportJson`: a test fails if the prompt documents a field the import doesn't read, or the other way round.

## Stories
- [x] **P41.1 — Paste the plan, copy one prompt** (2026-12-23)
  - **Acceptance criteria:**
    - [x] The import modal has an optional "Your plan" box above "Copy prompt for your AI", with a hint for PDFs and photos.
    - [x] With a plan, the copied prompt ends with the plan between `<<<PLAN` / `PLAN>>>` markers and "Reply now with the JSON only", and the status says the plan was copied too. Without one, the prompt is unchanged.
    - [x] At most 20,000 characters (`PLAN_TEXT_MAX`); the box is cleared each time the modal opens.
    - [x] **Prompt review:** the rules now cover what had no field (RPE/RIR, drop sets, pyramids, to failure/AMRAP, warm-up sets), say that numbers are whole numbers only, give the `durationSeconds` limit, and say `exerciseName` may be the coach's own name with `custom`.
    - [x] English and Spanish text; unit tests for the prompt and the modal.
  - **Notes:** `buildAiImportPrompt(exercises, planText?)` in the domain; Download skill is unchanged (it has no plan). The review found the schema in step: every `routine_exercises` field the app writes (sets, reps range, seconds, superset, notes) has a prompt field, and every catalog exercise's first muscle group is a valid slug. To failure with no number becomes `repsMin: 1` with "To failure" at the start of the notes. No database change.
- [ ] **P41.2 — "Open in ChatGPT / Claude"** (later): open the chat with the prompt already filled in. A link can't carry the full exercise list, so it needs a shorter list first.
