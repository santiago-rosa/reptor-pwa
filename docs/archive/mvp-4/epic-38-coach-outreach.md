# Epic 38 — Coach Outreach Readiness

MVP 4 (Reptor 2.0) · Status: **Done** (2/2), 2026-12-22 · [Roadmap](../../roadmap.md)

## Epic Goal
Make the first minute work for a coach who finds Reptor on Instagram or gets a link by DM, before the owner starts messaging coaches (decided 2026-12-18, after the Instagram carousel). Coach invite links (P35.2) follow this epic.

## Stories
- [x] **P38.1 — Open in the real browser:** links opened inside Instagram, Facebook, Messenger, TikTok or LinkedIn load in that app's built-in browser, where Google refuses to sign in ("Error 403: disallowed_useragent"), the app can't be installed, and storage is the app's own. Sign-up is Google-only during the beta, so a coach arriving from Instagram couldn't create an account. The sign-in pages now offer the phone's real browser there instead.
  - **Implementation notes (2026-12-18):**
    - **`utils/inAppBrowser.ts`:** `detectInAppBrowser(ua)` recognises apps that name themselves in the user agent (Instagram; Messenger before Facebook, since both carry `FBAN`; TikTok; LinkedIn) and Android's generic WebView marker (`; wv)`). iOS gets no generic rule: the app installed to the home screen looks like a webview too, and must never be flagged.
    - **`GoogleSignInButton`** (sign-in and register) shows `InAppBrowserNotice` instead of the Google button in those browsers. Email sign-in stays, because it works there for existing accounts.
    - **The notice:**
      - **Android:** "Abrir en Chrome", an `intent://` link with the default browser as fallback.
      - **iPhone:** "Abrir en Safari" (`x-safari-https://…`, iOS 17+; some in-app browsers ignore it) plus the menu path ("••• → Abrir en el navegador externo").
      - **Everywhere:** "Copiar enlace".
    - **The address survives the jump:** the remembered invite (`postLoginRedirect`: `/join/…`, `/gym/join/…`) if there is one, otherwise the current page. Storage doesn't cross browsers, so the path itself has to travel.
    - **Tests:**
      - `inAppBrowser.test.ts`: 8 real-world in-app user agents, plus Safari, Chrome on iPhone and Android, desktop and the home-screen app, which must not trigger it.
      - `InAppBrowserNotice.test.tsx`: Google button vs notice, Safari and Chrome links, the remembered invite, copying, Spanish.
    - **Checked in Chrome** with Instagram's iPhone and Android user agents against the local stack: the panel shows, and the Android link keeps `/gym/join/<code>` after the redirect to sign-in.
    - **Still to check on real phones** (owner): Instagram on iPhone and Android, from the bio link and from a DM.
- [x] **P38.2 — Spanish names for the last catalog exercises:** 7 of 826 catalog exercises have no Spanish name (e.g. plain "Pull-Up", "Lat Pulldown"), so they show in English in Spanish mode. Found 2026-12-18 while preparing the Instagram screenshots.
  - **Implementation notes (2026-12-22):**
    - **The 7 rows** are legacy entries from the original seed, kept because old workouts reference them (each was logged once on live, none is in a routine). They had no `name_en` or `name_es`.
    - **Migration** `20261222215612_p38_2_spanish_exercise_names.sql`: data only. It sets `name_es` (and `name_en` to the name) only where `name_es` is empty, so re-running it is harmless and nothing in production needs to change first. The wording follows the catalog's own variants: Dominadas, Jalón al pecho, Remo sentado en polea baja, Press de banca, Press de banca inclinado, Curl con barra, Rueda abdominal (Ab wheel). Rollback: `supabase/rollbacks/p38_2_rollback.sql`.
    - **`seed.sql`** carries the same names, so a fresh local database matches live.
    - **Proven on the local stack** from live's state (the 7 rows set back to null): migration → 0 missing, re-run → 0, rollback → 7, migration again → 0.
    - **Integration:** `spanishNames.int.test.ts` checks, through the app's use case, that every catalog exercise has a Spanish name, including the legacy rows.
