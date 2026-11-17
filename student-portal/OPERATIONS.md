# Studio Italia launch runbook

## Before deployment

- Provision PostgreSQL and set `DATABASE_URL`.
- Set a random `SESSION_SECRET` with at least 32 characters.
- Set an HTTPS `APP_URL`.
- Create Stripe keys and set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.
- Configure private object storage for uploaded documents. The local `storage/documents` directory is only a development fallback and must not be treated as durable production storage.

## Release sequence

1. Run `npm ci`.
2. Run `npm run db:validate`.
3. Run `npm run db:generate`.
4. Run `npm run db:migrate -- --name initial_schema` against the deployment database.
5. Run `npm run typecheck` and `npm run build`.
6. Deploy the container or Next.js standalone output.
7. Configure Stripe webhook delivery to `/api/stripe/webhook` for `checkout.session.completed`.
8. Run `npm run test:smoke` with `BASE_URL` set to the deployed URL.
9. Confirm `/api/health` returns `status: "ok"`.

## Rollback

- Keep the previous container image available.
- Roll back the application image first if the issue is UI/API-only.
- Do not reverse database migrations automatically; inspect the migration and restore from the database backup when data rollback is required.
- Disable Stripe webhook delivery temporarily if payment events must be paused.

## Local demo accounts

- Student: `student@studio-italia.local` / `student123`
- Advisor: `advisor@studio-italia.local` / `advisor123`

These accounts are for local demonstration only and must be replaced by real user provisioning before launch.
