# Studio Italia Student Portal

Learning project and deployable portal for the Studio Italia student application workflow.

## Current release

The portal uses a strict TypeScript Next.js application with the two approved roles:

- Student
- Advisor / Consultant — Admin

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

### Learning loop

The normal development loop is:

1. Edit a TypeScript/React file under `app/` or shared logic under `lib/`.
2. Run `npm run typecheck` to catch type errors before the browser.
3. Run `npm run test:smoke` with the local server running to check the main role and security flows.
4. Commit and push to `main`; Vercel deploys the `student-portal` root automatically.

The production build regenerates Prisma Client and validates the production environment before compiling Next.js. On Vercel production builds, it also applies committed Prisma migrations before the build; preview builds do not change the database. Local builds keep using the JSON fallback unless a migration is run explicitly.

The UI remains the approved LTR wireframe. Server components load protected data, client components handle interactive actions, and repository functions keep database access separate from route handlers.

## Database foundation

The production Prisma schema targets PostgreSQL. The local version does not require a database server and uses `data/studio-italia.json` through `lib/local-repository.ts`.
In a PostgreSQL-enabled environment, run:

```bash
npm install
npm run db:generate
npm run db:validate
npm run db:migrate -- --name initial_schema
```

For an existing production database, use `npm run db:deploy` to apply committed migrations non-interactively. Set `MIGRATION_DATABASE_URL` to a direct PostgreSQL connection or Supabase’s IPv4-compatible session pooler (port 5432); keep the pooled `SUPABASE_DATABASE_URL` for application runtime queries. Do not use Supabase’s transaction pooler (port 6543) for Prisma migrations. The wrapper passes the selected URL to Prisma without exposing it in logs.

For a temporary cloud test environment only, seed the two demo accounts with `SEED_DEMO_DATA=true npm run db:seed`. Never run this against the launch database; replace these accounts with real users before production release.

For launch provisioning, create real accounts with `npm run provision:user`. Set `PROVISION_USER_ROLE`, `PROVISION_USER_NAME`, `PROVISION_USER_EMAIL`, `PROVISION_USER_PASSWORD`, and the matching `PROVISION_USER_CONFIRM=STUDIO_ITALIA:<ROLE>` environment variable. Students submit their own applications from the portal after signing in. The script never overwrites an existing account unless `PROVISION_ALLOW_UPDATE=true` is explicitly set.

After backing up the test database and verifying the real accounts, remove the demo dataset with `npm run purge:demo` only when both `PURGE_DEMO_DATA=true` and `PURGE_DEMO_CONFIRM=STUDIO_ITALIA_PURGE` are set. This command is intentionally destructive and must never be used against real student data.

The schema supports the two roles and the full student journey: student-submitted applications with country, searchable university selection, application date, and study type; one shared catalog of standard phases and prices; per-application progress; documents, appointments, payments, messages, notifications, audit logs, and editable account details (name, date of birth, city, phone, and password changes). A partial unique index prevents more than one current phase per application.

Students can start another application from the Applications view, complete the study details, and submit it to their advisor. The system reuses their existing advisor or assigns the least-loaded advisor for a first application. Each submission creates four ordered phase progress records, activates the first phase, and notifies both people. Advisors manage the shared phase prices in Phases and move individual applications in the Students Kanban. An unpaid phase follows shared pricing; a payment already in progress or confirmed keeps its recorded amount. A zero price means checkout is pending advisor pricing.
The shared-pricing migration initializes catalog prices at €0 and resets unfinished phases without an active payment to €0. Set the four catalog prices in the advisor view before accepting new paid applications.

The JSON repository is intentionally a development fallback; Prisma remains the production persistence model.

## Checks

```bash
npm run typecheck
npm run build
npm run check:env
npm run test:smoke
npm run test:application-flow
```

## Launch checklist

1. Use PostgreSQL for `DATABASE_URL` and run the Prisma migration in the deployment environment.
2. Set a random `SESSION_SECRET` with at least 32 characters.
3. Set an HTTPS `APP_URL`. Stripe is optional during the initial launch; when payments are enabled, configure both Stripe secrets and the webhook endpoint at `/api/stripe/webhook` for Checkout completion, expiry, and asynchronous payment success/failure events.
4. Store uploaded documents in managed private object storage before launch; the local filesystem is development-only. Set `STORAGE_PROVIDER=supabase` with a private Supabase bucket, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET`, or configure S3-compatible storage.
   Configure `DOCUMENT_MAX_BYTES` and `DOCUMENT_QUOTA_BYTES` to control per-file and per-student storage usage.
5. Run `npm run typecheck`, `npm run build`, and `npm run check:env` in CI.
6. Run `npm run test:smoke` against the deployed URL after release and confirm `/api/health` reports `checks.launch: "ready"`, `payments: "live"`, `demoAccounts: "not-detected"`, and an empty `launchIssues` array. A liveness response with `status: "ok"` can still represent a healthy test environment when the launch gate is blocked.
7. Run `BASE_URL=https://your-domain.example npm run verify:release` as the final fail-closed release gate. It exits successfully only when the deployed production checks are ready.

The repository includes a GitHub Actions workflow at `.github/workflows/ci.yml` that runs
dependency installation, Prisma generation, type checking, production build, and environment validation on every push and pull request.

Cloud test deployment uses Supabase through the optional `SUPABASE_DATABASE_URL` runtime override.

The current cloud topology is Vercel for the Next.js application, Supabase PostgreSQL for persistence, and a private Supabase Storage bucket for student documents. No secret is required in the browser: service-role credentials stay in server-only Vercel variables.

## Container deployment

The included `Dockerfile` builds the Next.js standalone server. Pass production secrets as
runtime environment variables; do not bake `.env` files or uploaded documents into the image.

See [OPERATIONS.md](./OPERATIONS.md) for the release and rollback runbook.

See [LEARNING.md](./LEARNING.md) for the guided explanation of the architecture and implementation phases.

## Payment integration

Payments run in local test mode during development when Stripe is not configured. In production,
online checkout remains unavailable until both Stripe secrets are configured.
When Vercel’s managed Stripe integration is connected to another sandbox, set the account-specific
`STUDIO_ITALIA_STRIPE_SECRET_KEY` and `STUDIO_ITALIA_STRIPE_WEBHOOK_SECRET` overrides; these take precedence.
The server creates Stripe Checkout Sessions and only activates the next application phase
after the signed `checkout.session.completed` webhook is received. The local completion
endpoint is disabled when `NODE_ENV=production`.
