# Studio Italia launch runbook

## Before deployment

- Provision PostgreSQL and set `DATABASE_URL`.
- Set a random `SESSION_SECRET` with at least 32 characters.
- Set an HTTPS `APP_URL`.
- Create Stripe keys and set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.
- Configure private object storage for uploaded documents. The local `storage/documents` directory is only a development fallback and must not be treated as durable production storage.

### Vercel + Supabase production variables

For the current architecture, configure these server-side variables in the Vercel project (Production and Preview as appropriate):

- `SUPABASE_DATABASE_URL` — pooled PostgreSQL connection string.
- `SESSION_SECRET` — random value of at least 32 characters.
- `APP_URL` — the public HTTPS application URL.
- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.
- `STORAGE_PROVIDER=supabase`.
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET`.

Keep the Supabase Storage bucket private. The service role key must never be exposed as a `NEXT_PUBLIC_*` variable or committed to Git.

## Release sequence

1. Run `npm ci`.
2. Run `npm run db:validate`.
3. Run `npm run db:generate`.
4. Run `npm run db:deploy` against the deployment database.
5. Run `npm run typecheck` and `npm run build`.
6. Deploy the container or Next.js standalone output.
7. Configure Stripe webhook delivery to `/api/stripe/webhook` for `checkout.session.completed`.
8. Run `npm run test:smoke` with `BASE_URL` set to the deployed URL.
9. Confirm `/api/health` returns `status: "ok"`.
10. Confirm the deployed `/api/health` response includes `database: "passed"` and no environment issues. A successful Git push alone is not proof that Vercel deployed the new commit.

Until Stripe is intentionally configured, `/api/health` is expected to report `status: "degraded"` with only the two Stripe environment issues. Database and application checks should still pass; do not mark the release ready for paid production until Stripe secrets and webhook delivery have been verified.

## Rollback

- Keep the previous container image available.
- Roll back the application image first if the issue is UI/API-only.
- Do not reverse database migrations automatically; inspect the migration and restore from the database backup when data rollback is required.
- Disable Stripe webhook delivery temporarily if payment events must be paused.

## Local demo accounts

- Student: `student@studio-italia.local` / `student123`
- Advisor: `advisor@studio-italia.local` / `advisor123`

These accounts are for local demonstration only and must be replaced by real user provisioning before launch.
