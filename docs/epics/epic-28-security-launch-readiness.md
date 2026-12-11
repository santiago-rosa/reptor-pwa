# Epic 28 — Security & Launch Readiness

MVP 4 (Reptor 2.0) · Status: **Not Started** · [Roadmap](../roadmap.md)

## Epic Goal
Close the security hole from the exposed credentials and let anyone with a Google account sign in. This comes before any new feature.

## Definition of Done
- Every story's acceptance criteria are checked below.
- No secret is in the repository or its history that still works on live.

## Stories
- [ ] **P28.1 — Rotate the exposed Supabase credentials** (**top priority: next story**)
- [ ] **P28.2 — Google sign-in for every user**
- [ ] **P28.3 — Confirm the AI import's Save button is visible on phones** (bug check)

---

### P28.1 — Rotate the exposed Supabase credentials
**Scope:** find which credential reached GitHub: the anon/publishable key, the service-role/secret key, the database password, or an access token. The anon key is public by design, because it ships in the app bundle and RLS protects the data. The service-role key and the DB password bypass RLS, so they are urgent. Rotate every credential that bypasses RLS in the Supabase dashboard, then update the GitHub Actions secrets (`ci.yml` deploy job) and the Vercel env vars. Redeploy and check the live app. Add a secret-scanning guard: GitHub secret scanning / push protection, and make sure `.env*` stays in `.gitignore`.
#### Acceptance Criteria
- [ ] The leaked credential no longer works against the live project.
- [ ] CI deploys and the live app work with the new credentials, checked with a smoke test after the deploy.
- [ ] Push protection or an equivalent check blocks committing a Supabase secret.

### P28.2 — Google sign-in for every user
**Scope:** while the Google Cloud OAuth consent screen is in **Testing**, only up to 100 listed test users can sign in. Publishing it ("In production") opens it to every Google account. We ask only for basic scopes (`openid`, `email`, `profile`), so there's no security audit. To show our app name and logo instead of an "unverified" look, Google verifies the brand, and that needs a home page, a privacy policy and a domain we own.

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
