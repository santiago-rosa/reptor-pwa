# Epic 37 — Custom Domain & Cloudflare Hosting

MVP 4 (Reptor 2.0) · Status: **Done** (3/3 with P37.3 cancelled) · [Roadmap](../../roadmap.md)

## Epic Goal
Move Reptor from `reptor-pwa.vercel.app` to its own domain, **reptor.app**, hosted on Cloudflare, without losing anyone's data or breaking a link already handed out (coach invites, printed gym QR codes).

Decided 2026-12-18, earlier than the 2026-12-16 plan ("stay on vercel.app until 3–4 coaches"): Reptor is about to charge coaches (Mercado Pago links first), and Vercel's free Hobby plan is for non-commercial use only, while Cloudflare's free plan allows commercial use. The domain was registered on Cloudflare the same day. Supabase stays the backend.

## Rules
1. ~~**Both hosts serve the app until the move is over.**~~ (Dropped 2026-12-18 with P37.3: no clients yet.) Vercel keeps `reptor-pwa.vercel.app` live while Cloudflare serves `reptor.app`. Each phone's installed app, its signed-in session, its settings and its **offline queue** belong to one address, so nobody is pushed off the old one while workouts are waiting to sync.
2. **The app never names its host.** Links, QR codes and the sign-in return address come from the address the app is opened on. Host-specific setup lives only in the deploy config and CI.
3. **Old links keep working forever.** Once Vercel stops serving the app, it becomes a redirect-only stub, so `/join/<code>` and `/gym/join/<code>` on the old address land on the same path on reptor.app.
4. **Every deploy is smoke-checked** on every host it reaches (ADR 22, ADR 23).

## Stories
- [x] **P37.1 — Cloudflare hosting alongside Vercel:** the app is host-neutral, CI also builds it and uploads it to a Cloudflare Worker (static assets, single-page routing), smoke-checked. Vercel stays the main address. After merge, `reptor.app` is attached to the Worker and added to Supabase Auth's redirect URLs (manual, dashboard only).
  - **Implementation notes (2026-12-18):**
    - **Host-neutral app:** sign-in and email confirmation return to `authRedirectUrl()` (`window.location.origin` + `/`) instead of the per-host `VITE_AUTH_REDIRECT_URL`, removed from `.env.example` and `scripts/local-env.sh`. Invite and gym links were already origin-based.
    - **Build:** `vite.config.ts` demands a real `https://<project>.supabase.co` for any production build (`PRODUCTION_BUILD=1`, or `VERCEL_ENV=production`), and the version stamp reads only `VITE_APP_COMMIT`.
    - **`wrangler.jsonc`:** Worker `reptor`, static assets from `dist/`, `not_found_handling: single-page-application`, `workers_dev` on. Checked locally with `wrangler dev` (4.176): `/`, `/join/…`, `/gym/join/…` and deep routes get `index.html` with or without a navigation header; files keep their types; `index.html` and `sw.js` are served `max-age=0, must-revalidate`. A missing script gets `index.html` (Vercel gave a 404); browsers report that as a failed module load, which the stale-chunk reload (ADR 53) already catches. `wrangler deploy --dry-run` and `scripts/smoke-check-deploy.sh` both pass against the local Worker.
    - **CI deploy job:** after Vercel and its smoke check, `npm ci`, a build with `PRODUCTION_BUILD=1` and the `production` environment's `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` variables (set 2026-12-18) and `VITE_SUPPORT_WHATSAPP` secret, `npx wrangler@4 deploy` with the `CLOUDFLARE_*` secrets, then the smoke check on the `*.workers.dev` address it prints.
    - **Privacy page:** names Vercel and Cloudflare as hosts (updated 2026-12-18, EN/ES).
    - **Docs:** README deploy, secrets and troubleshooting sections; the stale "Vercel preview" text is gone (previews have been off since `vercel.json`). ADR 54.
    - **Tests:** `wranglerConfig.test.ts` (static assets, single-page routing, workers.dev on) and `authOptions.test.ts`.
    - **After merge (dashboard, manual):** attach `reptor.app` to the `reptor` Worker (Workers & Pages → reptor → Settings → Domains & Routes → Add → Custom domain), and add `https://reptor.app/**` to Supabase Auth → URL Configuration → Redirect URLs (keep the Vercel one). Until then, Google sign-in on reptor.app lands back on the Site URL (Vercel).
- **Changed 2026-12-18 (product owner):** there are no clients yet, only friends testing the app, so the move is done at once: no "we moved" banner, and Vercel stops serving the app as soon as reptor.app is the main address. Friends who installed the old address reinstall from reptor.app. Rule 3 stays: the old address redirects.
- [x] **P37.2 — reptor.app is the only address:** CI deploys the app only to Cloudflare and smoke-checks `https://reptor.app`; the old Vercel address becomes a permanent redirect to the same path on reptor.app; the privacy page names only Cloudflare; Supabase Auth's Site URL moves to reptor.app.
  - **Found 2026-12-18:** the Site URL was `https://reptor-pwa-santiago-rosa.vercel.app` (Vercel's team alias). A return address missing from Supabase's Redirect URLs falls back to it, which is how a reptor.app sign-in first ended on Vercel, until `https://reptor.app/**` was added.
  - **Implementation notes (2026-12-18):**
    - **`vercel.json`** is a redirect stub: one permanent rule, `/:path*` → `https://reptor.app/:path*`, and no rewrite. Git deploys stay off. `vercelRedirect.test.ts` replaces the rewrite test.
    - **CI deploy job:** build, `wrangler deploy`, smoke check `https://reptor.app`; only then the Vercel deploy (the redirect stub) and `scripts/check-redirect.sh` (`/`, `/join/…`, `/gym/join/…` must answer 301/308 to the same path on reptor.app; tested against a local redirect server and against today's Vercel, which it correctly fails). So the old address never points at a reptor.app that didn't pass.
    - **Installed apps on the old address** keep running from their service worker and still sync with Supabase; their update check now fails and is ignored (`registerAppUpdates` catches it), so they stay on their current version until reinstalled from reptor.app.
    - **`wrangler.jsonc`** declares no domains (reptor.app is attached in the dashboard). Reports from Wrangler's source say that once the config lists any custom domain, each deploy replaces the Worker's domains with that list; a test now keeps domains out of the file.
    - **Privacy page:** "Cloudflare hosts the app" (EN/ES).
    - **README:** production is reptor.app; deploy, rollback (Cloudflare), secrets and troubleshooting updated.
    - **Fix after the first deploy (2026-12-18):** Vercel's `/:path*` doesn't match the bare root, so `/` kept serving the old app while every deep link redirected. The new redirect check failed the deploy on exactly that. `vercel.json` now has its own rule for `/`.
    - **Manual (product owner):** Supabase → Authentication → URL Configuration → Site URL = `https://reptor.app`. Keep the Vercel entries in Redirect URLs until P37.4.
- [ ] ~~**P37.3 — "We moved" on the old address**~~ **Cancelled 2026-12-18:** no clients yet (see above).
- [x] **P37.4 — Stop deploying to Vercel:** once the redirect is live, CI's Vercel steps, the `VERCEL_*` secrets and the `VERCEL_ENV` build guard go; the Vercel project stays, serving its last deploy (the redirect). Then remove the Vercel entries from Supabase's Redirect URLs (keep localhost) and the old `VITE_*` values from Vercel's settings.
    - **Done (2026-12-23):** `ci.yml`'s deploy job ends at the reptor.app smoke check; the Vercel deploy and the redirect check left it (`scripts/check-redirect.sh` stays for a manual check). `vite.config.ts`'s production guard reads only `PRODUCTION_BUILD=1`. `vercel.json` and its test stay: they describe what the Vercel project still serves. README (deploys, secrets, troubleshooting) and CLAUDE.md now name only Cloudflare.
    - **Manual (product owner), after the merge:** delete the `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` secrets from the `production` environment; remove the Vercel entries from Supabase's Redirect URLs (keep localhost); remove the `VITE_*` values from the Vercel project's settings; check the old address still redirects.

**After this epic:** a "Pay" button for coaches with a Mercado Pago link (P33.4 billing stays manual), then automatic monthly subscriptions when manual tracking gets heavy.
