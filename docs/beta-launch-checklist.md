# Free beta launch checklist

The minimum before offering Reptor to coaches found on Instagram, free, on `reptor-pwa.vercel.app` (no custom domain yet; see the domain note at the end). Checked against the code and the live project on **2026-12-16**.

Legend: ✅ ready · ⚠️ partly / needs a manual check · ❌ missing

## 1. Blockers (do before the first stranger signs up)

- [x] ✅ **Email sign-up only works for you.** *Done in P34.1: Google-first.* Live uses Supabase's built-in email sender, which **only delivers to the Supabase team's own addresses** and a few emails per hour ([docs](https://supabase.com/docs/guides/auth/auth-smtp)). A coach who registers with email and password never gets the confirmation email and is stuck. All 10 live users signed in with Google, so nobody has hit it yet. Pick one:
  - **a. Google-first (no cost, 1 small story):** make "Continue with Google" the main button and hide or soften email sign-up. Most Instagram coaches have a Gmail.
  - **b. Custom SMTP (free tier):** Brevo works with a single verified sender address (no domain needed); Resend needs a domain. Set it in Supabase → Auth → SMTP and raise the email rate limit.
  - Recommended: **a now**, b when the domain is bought.
  - Prove it: register on live with a non-team email address.
- [ ] ❌ **No "forgot password".** There is no reset flow in the app (`resetPasswordForEmail` is never called). It needs working email (b above). With Google-first it only affects email accounts, but those users would be locked out for good.
- [x] ✅ **Privacy policy and terms.** *Done in P34.2: `/privacy` and `/terms`.* Coaches will enter their clients' training data, and a coach sees a client's workouts. A short page in English and Spanish, reachable without signing in, linked from sign-in: what we store (account, workouts, notes, coach access), who sees it, that it's a free beta with no guarantees, how to delete your account (email you for now), and a contact. Also needed later for Google publishing (P28.2).
- [x] ✅ **A way to reach you from the app.** *Done in P34.3: Help & feedback in Profile (WhatsApp).* There is no feedback or support link. Add one in Profile (WhatsApp, Instagram DM or email). Beta feedback is the point of the beta.
- [ ] ⚠️ **End-to-end dry run on live, on real phones.** With two fresh Google accounts (not yours): coach opens a coach invite link from admin mode (P35.2) → signs up → turns on Trainer Mode → creates a plan → sends the invite link → client opens it on a phone without the app → joins → installs the PWA → logs a workout (also once offline) → coach sees it and leaves feedback. Do it once on iPhone (Safari) and once on Android (Chrome), in Spanish.
  - ~~Includes the open manual checks: **P28.3** (AI import's Save button on phones) and **P19.1** (client Progress tab).~~ Both confirmed 2026-12-24.

## 2. Should do (before more than a handful of coaches)

- [ ] ❌ **Backups.** The project is on the Supabase **Free plan: no backups you can restore**. Losing a coach's client history would end the beta. Options:
  - **Supabase Pro** (~$25/month): daily backups, no pausing. Worth it once real clients log real workouts.
  - Or a scheduled `pg_dump` you keep privately. ⚠️ **Not** as a GitHub Actions artifact: the repo is public, so artifacts would expose user data unless encrypted.
- [ ] ⚠️ **Free-plan pausing.** Free projects pause after about 7 days of low activity. Active beta users prevent it, but a quiet week (holidays) could take the app down until you resume it in the dashboard. Pro removes the risk.
- [x] ✅ **Crash safety net.** *Done in P34.4: crash screen and not-found page.* There is no error boundary, so a render error shows a blank screen (as in the 2026-12-05 black-screen incident), and unknown top-level URLs render nothing. Add a top-level "Something went wrong · Reload" screen and a not-found route.
- [ ] ❌ **Knowing when it breaks.** There is no error tracking. Sentry's free tier (or similar) tells you about crashes before a coach does. Its privacy section must be in the privacy policy.
- [x] ✅ **"Beta" framing in the app.** *Done in P34.3: Beta tag and "Free during the beta".* A small "Beta" tag, and a line on sign-in or the coach screen saying it's free during the beta. It sets expectations and explains rough edges.
- [ ] ⚠️ **Coach "how to start" guide.** One short page or pinned post in Spanish: turn on Trainer Mode, create a plan (or import one with AI), invite a client, what the client sees. The first coaches will mostly ask you on WhatsApp anyway.

## 3. Already in place ✅

- **Security:** RLS on every table, `anon` reads nothing, and admin RPCs check the caller and are pgTAP-tested. The advisors only list expected items: SECURITY DEFINER RPCs that check permissions inside, two lock-down tables with no policies by design, and leaked-password protection (Pro only).
- **Sign-in with Google** works for any Google account (consent screen in Testing, not enforced for basic scopes; see P28.2 for the risk).
- **Coach ↔ client flow:** invite links work on phones without the app (SPA rewrite), multi-coach, notes and feedback, pending feedback, templates.
- **Athlete core:** offline logging with sync, history, progress, editing and deleting workouts.
- **Spanish and English**, dark and light themes, installable PWA with the new icon (live, checked 2026-12-16).
- **Admin mode:** you can see every coach, their clients and payment status (`/admin`). That's enough usage insight for the beta, so no analytics tool is needed yet.
- **Safe deploys:** CI runs every suite; migrations reach live only through CI.
- **Free-tier limits** are far away (50k monthly users, 500 MB database; live has 10 users and 54 workouts).

## 4. Outside the app

- [ ] Instagram profile: picture (`docs/brand/instagram-1080.png`), bio with the app link, and 3–5 posts or a short screen recording showing a coach creating a plan and a client logging it.
- [ ] A short message to send coaches: what it is, free during beta, what you ask in return (feedback, 2–3 clients), how to reach you.
- [ ] A place for beta coaches: a WhatsApp group or broadcast list for updates and quick support.
- [ ] Decide what "free beta" means: how long it lasts and what happens after (e.g. "founding coaches keep a discount"). Say it upfront.

## Not needed yet

- Custom domain: deferred until 3–4 coaches are active, then a "we moved" banner (see P28.2 notes).
- Google consent-screen publishing and brand verification (P28.2): needs the domain and the privacy page.
- Analytics, payments in the app, transactional invite emails, a data export, an in-app account-deletion button (an email request is fine for a beta, if the privacy policy says so).
