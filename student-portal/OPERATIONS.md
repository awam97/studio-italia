# Studio Italia launch runbook

## Before deployment

- Provision PostgreSQL and set `DATABASE_URL`.
- Set a random `SESSION_SECRET` with at least 32 characters.
- Set an HTTPS `APP_URL`.
- Stripe is optional for the initial launch. Add `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` only when online payments are enabled.
- Configure private object storage for uploaded documents. The local `storage/documents` directory is only a development fallback and must not be treated as durable production storage.

### Vercel + Supabase production variables

For the current architecture, configure these server-side variables in the Vercel project (Production and Preview as appropriate):

- `SUPABASE_DATABASE_URL` — pooled PostgreSQL connection string used by the application at runtime.
- `MIGRATION_DATABASE_URL` — direct PostgreSQL or Supabase session-pooler connection string used by Prisma migrations. Use port 5432; the session pooler is the IPv4-compatible option for Vercel builds. Do not use Supabase’s transaction pooler on port 6543 for migrations.
- `MIGRATION_BASELINE_EXISTING_SCHEMA` — set to `1` for one production build only when the verified initial tables already exist but `_prisma_migrations` does not; the build marks the initial migration as applied and then runs the remaining migrations.
- `MIGRATION_BASELINE_MIGRATION` — baseline migration name; keep the default unless the verified database baseline is different.
- `SESSION_SECRET` — random value of at least 32 characters.
- `APP_URL` — the public HTTPS application URL.
- `SITE_URL` (optional) — the address search engines and social previews use for canonical links, the sitemap and robots.txt. Defaults to `https://studioinitalia.net` (lib/site.ts); set it only to point those links somewhere else.
- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` — optional until online payments are enabled; set both together.
- `STUDIO_ITALIA_STRIPE_SECRET_KEY` and `STUDIO_ITALIA_STRIPE_WEBHOOK_SECRET` — optional account-specific overrides. Set both when Vercel’s managed Stripe integration is connected to a different sandbox; the application prefers these values over managed `STRIPE_*` variables.
- `STORAGE_PROVIDER=supabase`.
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET`.

Keep the Supabase Storage bucket private. The service role key must never be exposed as a `NEXT_PUBLIC_*` variable or committed to Git.

## Release sequence

1. Run `npm ci`.
2. Run `npm run db:validate`.
3. Run `npm run db:generate`. Production builds also run `npm run check:env` automatically before compiling, so missing database, HTTPS, storage, session, or Stripe settings fail the deployment early.
4. Production Vercel builds automatically run `npm run db:deploy` through the build wrapper before compiling. Preview builds do not mutate the database. For other deployment targets, run `npm run db:deploy` against the deployment database. The command prefers `MIGRATION_DATABASE_URL` (direct PostgreSQL or session pooler on port 5432) and applies all committed migrations, including the messaging migration.
5. If an existing database contains the verified initial tables but no Prisma migration history, set `MIGRATION_BASELINE_EXISTING_SCHEMA=1` in Vercel Production for one successful build. Remove it afterward; future builds should run ordinary `prisma migrate deploy` without baselining.
6. Run `npm run typecheck` and `npm run build`.
7. Deploy the container or Next.js standalone output.
8. Run `npm run test:smoke` with `BASE_URL` set to the deployed URL and `SMOKE_STUDENT_EMAIL`, `SMOKE_STUDENT_PASSWORD`, `SMOKE_ADVISOR_EMAIL`, and `SMOKE_ADVISOR_PASSWORD` set through your secure shell or CI secret store. The script keeps local demo defaults only when those variables are absent.
9. Confirm the deployed `/api/health` response includes `status: "ok"`, `database: "passed"`, `payments: "live"`, `demoAccounts: "not-detected"`, `launch: "ready"`, an empty `launchIssues` array, and no environment issues. A successful Git push alone is not proof that Vercel deployed the new commit. A `status: "ok"` response with `launch: "blocked"` is only a healthy test environment, not a release approval.
10. When Stripe is enabled, configure webhook delivery to `/api/stripe/webhook` for `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, and `checkout.session.async_payment_failed`, then rerun the smoke test.
11. Provision real Student and Advisor accounts with `npm run provision:user`, verify their access, back up the test database, and remove the demo dataset with the separately guarded `npm run purge:demo` command before opening the portal to real users.
12. Run `BASE_URL=https://your-domain.example npm run verify:release` from a secure environment. The command fails closed unless the deployed health endpoint confirms the production launch gate is ready.

The `Students` view is the assigned pipeline: it shows each application on the standard four-phase Kanban board, where advisors move applications between phases. `Advisor → Phases` holds one price list for the four standard phases; saving it applies to new applications and to every unpaid, unfinished phase of existing ones. Phase names and order are standard and cannot be changed. Students choose their own study destination details when they create an application.

Without Stripe, the application can run as an onboarding pilot for documents, appointments, notifications, and advisor workflows. It is not launch-ready for paid phases: the payment screen remains visible but online checkout is clearly disabled, and the payment API refuses to create production test payments until Stripe is configured with a live account.

### Enable Stripe payments

1. Sign in to the [Stripe Dashboard](https://dashboard.stripe.com/webhooks) and create a webhook endpoint for `https://studio-italia.vercel.app/api/stripe/webhook`.
2. Subscribe the endpoint to `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, and `checkout.session.async_payment_failed`.
3. Copy the endpoint's signing secret (`whsec_...`) into the Vercel Production variable `STRIPE_WEBHOOK_SECRET`.
4. Keep `STRIPE_SECRET_KEY` as the server-side secret key (`sk_test_...` for testing or `sk_live_...` for live payments). If the Vercel-managed Stripe connection points to another sandbox, use the `STUDIO_ITALIA_STRIPE_*` overrides instead. Do not use a publishable key or `STRIPE_MCP_KEY` for the server secret.
5. Redeploy the Production deployment and verify `/api/health` returns `status: "ok"`; do not test with a real payment until the webhook is receiving signed events.

### Enable email (SMTP)

1. Sign in as the IT admin and open **Settings → SMTP server**.
2. Fill in the host, security (STARTTLS on 587 or SSL/TLS on 465), port, username, password and sender email, then save. The password is encrypted with a key derived from `SESSION_SECRET` and is never sent back to the browser; if `SESSION_SECRET` changes, enter the SMTP password again.
3. Use **Send test email** to confirm delivery.
4. Leave "Email students and advisors when they get a portal notification" on to email every portal notification to its recipient. Password reset links are sent whenever SMTP is configured. Accounts on the demo `.local` domain never receive email.

Without SMTP, notifications stay in the portal only, and the forgot-password form cannot deliver links (in local development the link is printed in the server log instead).

### Enable Google Meet links (free)

Each advisor connects their own Google account on **Calls → Connect Google Meet**; every booked call is then added to their Google Calendar with a Meet link, shown to the student and advisor and included in the notification emails. Cancelling a call deletes the event.

1. In Google Cloud (free, no billing): create a project, enable the **Google Calendar API**, set up the consent screen (External, scopes `openid`, `email`, `https://www.googleapis.com/auth/calendar.events`) and **publish it to In production**. In Testing, Google expires refresh tokens after 7 days. Until the app is verified, advisors see an "unverified app" warning (allowed for up to 100 accounts).
2. Create a **Web application** OAuth client with the redirect URI `${APP_URL}/api/advisor/google/callback`.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Vercel (Production) and redeploy.

The same OAuth client powers **Continue with Google** on the login and register pages: add a second redirect URI `${APP_URL}/api/auth/google/callback`. An existing account signs in with its own role; a new email always becomes a student (advisors and IT admins are created by the IT admin). Google-created students get a random password and can set one with "Forgot password".

Refresh tokens are encrypted with a key derived from `SESSION_SECRET`; if it changes, advisors are asked to reconnect. Without the two variables the Google Meet button is hidden and calls work as before.

Accounts created by an advisor (students) or by the IT admin (advisors) get a temporary password and must choose their own on first sign-in.

### Enable official calls and scholarships (scraper)

The portal reads official university, DSU and MAECI pages once a day and shows the calls, deadlines, required documents and conditions on each university's Admissions and Scholarships tabs, with the academic year and the date of the last change. The pages are listed in `lib/official-calls/sources.ts`.

1. Create an API key at [platform.claude.com](https://platform.claude.com/) and set `ANTHROPIC_API_KEY` in Vercel (Production). The scraper uses Claude only when a page has changed; unchanged pages cost one HTTP request.
2. Set `CRON_SECRET` in Vercel (Production) to a long random string. Vercel Cron sends it when it calls `/api/cron/official-calls` every day at 04:00 UTC (`vercel.json`).
3. Redeploy. To fill the data the first time without waiting for the daily runs, open IT admin → Settings → Official data and press **Check now** on each page.

The scraper identifies itself as `StudioItaliaBot`, obeys each site's robots.txt, and keeps the last good data when a page fails. Pages blocked by robots.txt show "Blocked by the site". To add a university or agency, add one line to `sources.ts`.

Without the API key, the portal still shows `lib/data/official-calls.json`: a snapshot read from the same official pages (checked 30 November 2026). Each item shows that date as its last update. Once the scraper stores newer data for a page, it replaces the snapshot for that page. To refresh the snapshot by hand, re-read the pages and edit the JSON with the same fields (`academicYear` is the year studies start).

## Rollback

- Keep the previous container image available.
- Roll back the application image first if the issue is UI/API-only.
- Do not reverse database migrations automatically; inspect the migration and restore from the database backup when data rollback is required.
- Disable Stripe webhook delivery temporarily if payment events must be paused.

## Local demo accounts

- Student: `student@studio-italia.local` / `student123`
- Advisor: `advisor@studio-italia.local` / `advisor123`

These accounts are for local demonstration only and must be replaced by real user provisioning before launch.

### Production account transition

Use the repository scripts rather than editing password hashes or role values directly in SQL. The provisioning script requires a role-specific confirmation token, enforces a 12-character minimum password, hashes credentials with scrypt, and does not update an existing account unless explicitly allowed. The demo purge script requires two independent confirmation variables, deletes related database records, and attempts to remove associated private-storage objects. Take a database and storage backup before running it.
