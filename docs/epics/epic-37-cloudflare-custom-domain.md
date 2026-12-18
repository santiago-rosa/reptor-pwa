# Epic 37 — Custom Domain & Cloudflare Hosting

MVP 4 (Reptor 2.0) · Status: **In Progress** (1/4) · [Roadmap](../roadmap.md)

## Epic Goal
Move Reptor from `reptor-pwa.vercel.app` to its own domain, **reptor.app**, hosted on Cloudflare, without losing anyone's data or breaking a link already handed out (coach invites, printed gym QR codes).

Decided 2026-12-18, earlier than the 2026-12-16 plan ("stay on vercel.app until 3–4 coaches"): Reptor is about to charge coaches (Mercado Pago links first), and Vercel's free Hobby plan is for non-commercial use only, while Cloudflare's free plan allows commercial use. The domain was registered on Cloudflare the same day. Supabase stays the backend.

## Rules
1. **Both hosts serve the app until the move is over.** Vercel keeps `reptor-pwa.vercel.app` live while Cloudflare serves `reptor.app`. Each phone's installed app, its signed-in session, its settings and its **offline queue** belong to one address, so nobody is pushed off the old one while workouts are waiting to sync.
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
- [ ] **P37.2 — reptor.app becomes the main address:** Supabase Auth's Site URL, the README and the smoke check move to reptor.app; Google sign-in checked from it.
- [ ] **P37.3 — "We moved" on the old address:** the app on `reptor-pwa.vercel.app` shows a banner pointing to reptor.app, only once the device's offline queue is empty (and says what to expect: sign in once more, reinstall the app).
- [ ] **P37.4 — Retire Vercel:** after a few weeks, Vercel only redirects (keeping old links working); the Vercel deploy step, `vercel.json` and its secrets go; the privacy page names only Cloudflare.

**After this epic:** a "Pay" button for coaches with a Mercado Pago link (P33.4 billing stays manual), then automatic monthly subscriptions when manual tracking gets heavy.
