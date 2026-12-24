# Epic 34 — Beta Readiness

MVP 4 (Reptor 2.0) · Status: **Done** (5/5) · [Roadmap](../../roadmap.md) · [Beta launch checklist](../../beta-launch-checklist.md)

## Epic Goal
Make the live app safe to hand to coaches found on Instagram, free, on `reptor-pwa.vercel.app`: they can sign up without getting stuck, know what happens to their data, can reach the owner, and never meet a blank screen.

## Definition of Done
- Every story's acceptance criteria are checked below.
- A coach with a Google account who isn't on the Supabase team can sign up on live, and the coach → client dry run in the checklist passes on iPhone and Android.

## Stories
- [x] **P34.1 — Google-first sign-in** (blocker: email sign-up can't deliver confirmation emails)
- [x] **P34.2 — Privacy policy and terms pages** (blocker)
- [x] **P34.3 — Contact and feedback link** (blocker)
- [x] **P34.4 — Crash screen and not-found page**
- [x] **P34.5 — Reptor logo in the app's title bars** (added 2026-12-16)

---

### P34.1 — Google-first sign-in
**Why:** live sends auth email through Supabase's built-in sender, which delivers only to the Supabase team's addresses ([docs](https://supabase.com/docs/guides/auth/auth-smtp)). A stranger who registers with email and password never receives the confirmation link. Every live user so far signed in with Google.

**Scope:**
- Register offers **only Google** while email sign-up is off, with a line saying why. The email form comes back by setting `VITE_EMAIL_SIGNUP=on` once custom SMTP is set up, with no code change.
- Sign-in keeps email and password for existing email accounts, folded behind "Sign in with email" so Google is the obvious path.
- Sign-in shows the new Reptor mark and a one-line tagline, so a coach arriving from Instagram knows where they are.
- No backend change. Forgot-password waits for SMTP (see the checklist).
#### Acceptance Criteria
- [x] With the flag unset, `/register` shows the Google button and no email form; with `VITE_EMAIL_SIGNUP=on` it shows the email form as before.
- [x] `/login` shows the Google button first; the email form appears after tapping "Sign in with email", and signing in with email still works.
- [x] Sign-in and register show the new mark and the tagline, in English and Spanish.
- [x] An invite link opened while signed out still lands on the invite after Google sign-in.

**Implementation notes (2026-12-16):**
- `utils/authOptions.ts` reads `VITE_EMAIL_SIGNUP` at runtime (`on` brings the email sign-up form back); documented in `.env.example` and ADR 49. Nothing to set on Vercel today.
- `/register` without the flag: "Sign up with Google", a line explaining that the beta uses Google, and the sign-in link. With the flag, the old form and its tests are unchanged (`RegisterPage.test.tsx` runs them with `vi.stubEnv`).
- `/login`: Google first; "Sign in with email" unfolds the existing form (new `LoginPage.test.tsx`).
- New `AuthBrand` (mark, "Reptor", tagline) on both screens. `src/assets/logo.svg` is now the brand mark (`docs/brand/reptor-mark.svg`) instead of the placeholder purple R.
- Invite links: no code change. `RequireAuth` already remembers the deep link before sending a signed-out user to sign in, and returns there after the Google redirect (covered by `RequireAuth.test.tsx`); it's in the manual test plan.

### P34.2 — Privacy policy and terms pages
**Scope:** `/privacy` and `/terms` (or one combined page), reachable without signing in, English and Spanish, linked from sign-in and register and from Profile. Content: what is stored (account, workouts, notes, coach access), who sees it (the user, their linked coaches, the owner as admin), processors (Supabase, Vercel, Google sign-in), free beta with no guarantees, how to delete an account (by contacting the owner), contact. Plain language, not legal boilerplate.
#### Acceptance Criteria
- [x] Both pages open signed out, in both languages, and are linked from sign-in, register and Profile.
- [x] The service worker serves them offline like any other route.

**Decisions (2026-12-16):** the page names the operator only as "Reptor"; support and account deletion go through **WhatsApp**.

**Implementation notes (2026-12-16):**
- `LegalPage` serves `/privacy` and `/terms` (the same page, `/terms` scrolled to the terms), as public routes next to `/login`. It follows the visitor's language (browser language when signed out). Back goes to the previous page, or to `/` when opened from a link.
- Content lives in `i18n/messages/legal.ts` as sections (EN/ES, plain language). It was checked against the code: stored data (`profiles` holds only email and name), admin visibility (`admin_list_coach_clients` returns names, emails, workout counts and the last date, not workouts), and the P18.4 rule that a disconnected coach keeps read-only history up to the disconnect date. Bump `lastUpdated` when it changes.
- WhatsApp: `utils/support.ts` builds a `wa.me` link from `VITE_SUPPORT_WHATSAPP` (any format, digits kept), so the number stays out of the public repo. Unset, the page shows a fallback line instead. **Set it in Vercel (Production) before merging**: CI builds on Vercel's servers with Vercel's env vars.
- Links: a small "Privacy & terms" under the sign-in and register cards, and a row in Profile above Sign out.
- Offline: no change needed, `navigateFallback` serves `index.html` for every route outside `/api/`.
- Not reviewed by a lawyer: it's a plain-language beta notice.

### P34.3 — Contact and feedback link
**Scope:** a "Send feedback / Get help" entry in Profile (athlete and coach) that opens the owner's chosen channel (WhatsApp, Instagram DM or email), prefilled with a short context line where the channel allows it. A "Beta" tag next to the app name.
#### Acceptance Criteria
- [x] Profile shows the contact entry in both modes and both languages, and it opens the chosen channel.
- [x] The "Beta" tag shows in the athlete header and the coach sidebar. *Adjusted: the athlete screens have no app-name header, so the tag sits where "Reptor" appears: sign-in and register, the coach sidebar and mobile header, and a "Reptor · Beta · Free during the beta" footer in Profile.*

**Implementation notes (2026-12-16):**
- Profile has a **Help & feedback** section: a short line and "Message us on WhatsApp", prefilled with "Hi Reptor! (<account email>)" so a request (including account deletion) can be matched to the account. The privacy link moved into the same section. Without `VITE_SUPPORT_WHATSAPP` the button hides and the privacy link stays. Profile is the same page in athlete and coach mode, so both get it.
- `BetaTag` (amber pill, text from `i18n/messages/support.ts`) in `AuthBrand`, both `TrainerLayout` headers and the Profile footer.
- Live check after P34.2's deploy: `/privacy` returns 200 and the bundle carries the `wa.me` link and the number.

### P34.4 — Crash screen and not-found page
**Scope:** a top-level error boundary that shows "Something went wrong" with Reload and Go home, instead of a blank screen. A catch-all route for unknown URLs with a link home. Optional: report the error to an error tracker later (not in this story).
#### Acceptance Criteria
- [x] A render error in any page shows the crash screen, in the user's language, and Reload recovers.
- [x] An unknown URL shows the not-found page, signed in or out.

**Implementation notes (2026-12-16):**
- `ErrorBoundary` (class, `components/ErrorBoundary.tsx`) wraps every route in the new `AppRoutes` (exported from `App.tsx` for tests). The crash screen offers Reload, Go to home and, when `VITE_SUPPORT_WHATSAPP` is set, "Tell us what happened": WhatsApp prefilled with the error name, message and path. It says a workout in progress is safe, which is true because `workoutSessionStore` is persisted on the device.
- `resetKey` is the current path: navigating away clears a crash without a reload, and the layouts aren't remounted on every navigation (no `key` on the boundary).
- Errors go to `console.error`; an error tracker can hook into `componentDidCatch` later.
- `NotFoundPage` is the top-level `*` route, outside `RequireAuth`, so it works signed in or out; its button goes to `/`, which sends a signed-out visitor to sign-in.
- Not covered: crashes in the hooks `App` runs above the router (offline sync, background refresh, theme). Those aren't render errors of a page.
- Flaky test seen once: `spanish.test.tsx` ("switching to Español on the Profile page…") failed in one full `npm test` run and passed alone and in three further full runs. Unrelated to this story; watch it.

### P34.5 — Reptor logo in the app's title bars
**Scope:** show the gator mark and the name at the top of the app, like other apps' title bars: the athlete screens get a slim title bar, and the coach and admin shells put the mark next to the name they already show. Tapping it goes to that mode's home.
#### Acceptance Criteria
- [x] Every athlete screen inside the app shell shows the mark, "Reptor" and the Beta tag at the top, linking to `/routines`. For coaches, the mode switch sits in the same bar.
- [x] The coach sidebar and mobile header, and the admin bar, show the mark next to the name.
- [x] Works in dark and light themes.

**Implementation notes (2026-12-16):**
- New `AppBrand` (mark, name, optional Beta tag, a link) used by `AppLayout`, `TrainerLayout` (links to `TRAINER_HOME`) and `AdminLayout` (links to `/admin`, no Beta tag next to its Admin badge).
- `AppLayout` gets a sticky `h-12` title bar at `z-40` (the nav-bar layer, per `layering.test.ts`). The coach's mode switch moved from the top of the content into it, so the content gains space instead of losing it. The workout screen (`/session`) stays full-screen with no title bar.
- Visual check with the compiled CSS in dark and light themes; layout tests cover the links and the Beta tag.

