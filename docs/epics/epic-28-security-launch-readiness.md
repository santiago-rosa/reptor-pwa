# Epic 28 — Security & Launch Readiness

MVP 4 (Reptor 2.0) · Status: **Not Started** · [Roadmap](../roadmap.md)

## Epic Goal
Tidy up the key that reached GitHub and let anyone with a Google account sign in. This comes before any new feature.

## Definition of Done
- Every story's acceptance criteria are checked below.
- No key in the repository or its history still works on live.

## Stories
- [ ] **P28.1 — Retire the publishable key from git history and turn on push protection** (low risk, small)
- [ ] **P28.2 — Google sign-in for every user** (parked until the public launch, 2026-12-11)
- [ ] **P28.3 — Confirm the AI import's Save button is visible on phones** (bug check)

---

### P28.1 — Retire the publishable key from git history and turn on push protection
**Finding (2026-12-11):** a scan of every commit on every branch and PR of the **public** repo, plus the last 15 CI logs, found only:
- the live **publishable** key and project URL in `.env.example` (commits `6753031`, 2026-11-22, until `239b59e` on 2026-11-25). This key is public by design: it ships in the app bundle, and RLS protects the data.
- `sb_secret_N7UN…` in CI logs. It's the local stack's built-in key, the same on every Supabase CLI install, printed by `supabase start`. It doesn't work on live.

No service-role key, database password or access token was found. `SUPABASE_DB_PASSWORD` and `SUPABASE_ACCESS_TOKEN` are GitHub Actions secrets, which GitHub masks in logs.

**Scope:** optional tidiness. Create a new publishable key in the Supabase dashboard, switch Vercel's env vars and `.env.local` to it, redeploy and smoke-check, then retire the old key. Turn on GitHub secret scanning and push protection for the repo. Keep `.env*` ignored (except `.env.example`).
#### Acceptance Criteria
- [ ] The publishable key in git history no longer works, and the live app works with the new key.
- [ ] Push protection blocks committing a Supabase secret.

### P28.2 — Google sign-in for every user
**Scope:** while the Google Cloud OAuth consent screen is in **Testing**, only up to 100 listed test users can sign in. Publishing it ("In production") opens it to every Google account. We ask only for basic scopes (`openid`, `email`, `profile`), so there's no security audit. To show our app name and logo instead of an "unverified" look, Google verifies the brand, and that needs a home page, a privacy policy and a domain we own.

**Status (checked 2026-12-11): parked until the public launch.** The consent screen (project number `1023792927420`, OAuth client `1023792927420-c09gbsv0…`) is in **Testing** with 0 test users, yet 10 Google accounts have signed in on live. Google appears not to enforce the test-user list for apps that ask only for basic scopes (it documents a similar exception for the 7-day refresh-token limit). So sign-in already works for anyone, and early customers need nothing. Risk: if Google starts enforcing it, new users fall back to email sign-up until the app is published. **Publishing needs** an app name, support email, home page URL and privacy policy URL (the Publish button is disabled without them), so it waits for steps 2–4.

**Moving to a custom domain later:** accounts and data are tied to the user, not the address, and Google's callback goes to Supabase, so nothing is lost. Per-domain browser state resets: users sign in once more, reinstall the PWA, and lose device settings (language, text size). Unsynced offline workouts live in the old domain's storage, so keep the old domain serving the app (Vercel can serve both) with a "we moved" banner for a few weeks before redirecting it. Add the new domain to Supabase Auth's redirect URLs next to the old one. Buying the domain before onboarding many clients keeps this small.

**Steps:**
1. **Check the current state** in Google Cloud Console → Google Auth Platform (formerly "OAuth consent screen") → *Audience*: publishing status and user cap. *Clients*: the Supabase callback `https://chxafsotrojcurokygrl.supabase.co/auth/v1/callback` is listed.
2. **Pick the public domain.** A `*.vercel.app` address can't be verified as ours, so brand verification needs a custom domain. Point it at Vercel, add it to Supabase Auth → URL configuration (Site URL + redirect URLs), and verify it in Google Search Console.
3. **Build public pages (code):** `/privacy` and `/terms`, reachable without signing in, in English and Spanish. The privacy policy must say what we store (account, workouts, coach access) and how to delete an account. The sign-in page links to both.
4. **Fill in the branding** (*Branding*): app name, support email, logo, home page, privacy and terms URLs, and the authorised domain.
5. **Publish the app** (*Audience* → Publish app), then submit for brand verification if Google asks. That usually takes a few days, and sign-in keeps working while it runs.
6. **Optional, paid:** a Supabase custom auth domain makes the Google screen show our domain instead of `…supabase.co`.
#### Acceptance Criteria
- [ ] A Google account that isn't on any test list can register and sign in on the live app.
- [ ] `/privacy` and `/terms` are reachable without signing in, in English and Spanish, and linked from sign-in.
- [ ] The consent screen is published, and branding verification is submitted or approved.

### P28.3 — Confirm the AI import's Save button is visible on phones
**Scope:** probably already fixed on 2026-12-10. Santiago will check it first. The bottom nav dropped to z-40 under the modal sheets, and `layering.test.ts` guards that. Re-test on a real phone (iOS Safari and Android Chrome, installed PWA and browser). If the button is still hidden, the likely cause is the sheet's height and the safe-area inset, not the z-order.
#### Acceptance Criteria
- [ ] On both phones, the import sheet's Save routine button is visible and tappable without workarounds.
