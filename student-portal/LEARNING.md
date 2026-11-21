# Studio Italia learning guide

This project is intentionally structured as a learning path. The approved LTR wireframe is implemented with two roles:

- Student
- Advisor / Consultant — Admin

## Technology map

| Concern | Where to look | What to learn |
| --- | --- | --- |
| Page views and layouts | `app/**/page.tsx` | Next.js App Router and server components |
| Interactive UI | `app/**/**.tsx` files marked `"use client"` | React state, events, and browser APIs |
| Shared portal template | `app/components/portal-layout.tsx` | Reusable components and composition |
| Responsive navigation | `app/components/portal-sidebar.tsx`, `app/globals.css` | Client state, responsive drawers, backdrop, and keyboard close behavior |
| Styling | `app/globals.css` | CSS variables, responsive layout, and the approved visual system |
| Authentication | `lib/session.ts`, `lib/auth.ts`, `app/api/auth` | Signed cookies, password hashing, expiry, and role checks |
| Data access | `lib/local-repository.ts` | Repository separation and local/production adapters |
| Production database | `prisma/schema.prisma`, `prisma/migrations` | PostgreSQL models, relations, indexes, and migrations |
| File storage | `lib/storage.ts`, `app/api/student/documents/upload` | Private object storage and file validation |
| Profile photo | `app/profile/profile-photo-form.tsx`, `app/api/profile/avatar` | Protected image uploads, storage replacement, and database metadata |
| Account details | `app/profile/profile-details-form.tsx`, `app/api/profile`, `lib/password.ts` | Validated profile fields, password verification, and safe profile persistence |
| Student communication | `app/components/message-thread.tsx`, `app/api/messages` | Role-scoped conversations, notifications, and audit logs |
| API boundaries | `app/api/**/route.ts` | Request validation, authorization, status codes, and audit logs |
| Security boundary | `lib/security.ts`, `next.config.ts`, `proxy.ts` | Same-origin checks, rate limiting, private response caching, and HTTP headers |
| Verification | `scripts/smoke-test.mjs` | End-to-end API checks and security regression tests |

## Suggested learning order

1. Open `app/layout.tsx` and `app/components/portal-layout.tsx` to understand the global font and shared shell.
2. Follow the login flow from `app/login/login-form.tsx` to `app/api/auth/login/route.ts` and `lib/session.ts`.
3. Compare `app/student/page.tsx` and `app/advisor/page.tsx` to see how role-specific server pages consume repository data.
4. Trace one document upload from `app/student/documents/upload-form.tsx` to the upload route, storage adapter, database record, notification, and advisor review.
5. Trace appointment selection in `app/student/appointments/appointment-picker.tsx` to the booking API and conflict check.
6. Trace a message from `app/student/messages` to `app/api/messages`, the recipient notification, and the advisor conversation view.
7. Trace phase activation in `app/student/payments` and `completePhasePayment`; Stripe Checkout is used when both server secrets are configured, while local test completion remains available only in development.
8. Study the advisor Kanban in `app/advisor/student-kanban.tsx` and `app/api/advisor/phases/[phaseId]/move`; a drag or keyboard selection calls an authorized server transition that completes earlier phases, activates the target, locks later phases, and records a notification and audit event.
9. Follow application creation from `app/student/applications/new/page.tsx` and `app/student/applications/application-form.tsx` to `app/api/student/applications`, `createStudentApplication`, the four standard phases, the advisor notification, and the audit log. Students own their applications: they create them and choose the study destination, and the new application is assigned to the advisor from their previous application (or the first advisor account). Advisors cannot create applications or edit study details; they set phase prices and statuses. Multiple applications for the same student keep each journey's data separate through the application selector, which also links to "New application".
10. Study the advisor calendar in `app/advisor/appointments/advisor-calendar.tsx`; the server page supplies assigned appointments, while the client component handles month navigation, Rome-time display, selected-day details, and cancellation actions.
11. Study `app/components/empty-state-card.tsx` and the mobile sidebar to see how the interface stays useful when a collection has no records and how the same shell adapts to small screens.
12. Follow a received message from `sendApplicationMessage` to its linked notification, the sidebar unread badge, and the read-state synchronization when the message or notification is opened.
13. Follow a profile update from `app/profile/profile-details-form.tsx` to `app/api/profile`, the repository adapter, the PostgreSQL migration, and the audit log. Password changes always verify the current password and never return password hashes.
14. Study `lib/application-phases.ts`, `app/advisor/phases/phase-price-list.tsx`, `app/api/advisor/phase-prices`, and `getStandardPhasePrices` / `updateStandardPhasePrices`. Every application receives the same four standard phases, and their prices come from one portal-wide price list (`StandardPhasePrice`). Saving the list updates new applications and every existing phase that is not completed and has no payment started, so a price never changes after a student starts paying. Phase status is changed from the Students board; the repository and partial unique database index enforce at most one current phase per application.
15. Follow application details from `app/components/study-details-fields.tsx` through `app/student/applications/editable-application-details.tsx` to `PATCH /api/student/applications/[applicationId]` and `updateStudentApplicationDetails`. The country catalog filters the searchable university list, `parseStudyDetails` in `lib/study-catalog.ts` validates the date, university, and study type again on the server, and completed applications can no longer be changed.
16. Study `app/advisor/messages/messages-workspace.tsx` to see how a conversation list selects one active chat while keeping the role-scoped `MessageThread` reusable.
17. Study `app/components/portal-sidebar.tsx` to see how the student's application switcher stays under the logo and preserves the current section while changing applications.
18. Follow student self-registration from `app/register/register-form.tsx` to `app/api/auth/register` and `createStudentAccount`. The route validates the name, email, and a 12-character minimum password, shares the login rate limiter, rejects duplicate emails, and signs the new student in.
19. Follow advisor-created accounts from `app/advisor/students/create-student-account.tsx` to `app/api/advisor/student-accounts`. The server generates a temporary password that is shown to the advisor once, and stores the advisor on the student's `assignedAdvisorId` so the student's first application is assigned to them.
20. Study `requestStudentDocument` and `fulfilRequestedDocument` in `lib/local-repository.ts`: an advisor request creates a `REQUIRED` document, and the student's upload form can attach a file to that request, which moves it to `PENDING_REVIEW`.
21. Study `deriveApplicationStatus`: after every payment or phase change the application status follows its phases (`DRAFT` until a phase is completed, `IN_PROGRESS` after that, `COMPLETED` when all four are complete). A phase priced at €0 cannot be paid; the advisor sets a price or moves the student forward.

## Development loop

Run these commands from the `student-portal` directory:

```bash
npm install
npm run dev
npm run typecheck
npm run build
npm run test:smoke
npm run test:application-flow
npm run verify:release
npm audit --omit=dev --audit-level=high
```

`npm run test:smoke` expects the local server to be running at `http://localhost:3000`. It checks authentication, role boundaries, protected documents, malformed requests, notifications, and payment ownership.
`npm run test:application-flow` also requires the local development server. It submits a student application, checks advisor assignment and shared prices, and restores the local JSON fixture afterward. It refuses non-local URLs or a production server.
`npm run verify:release` is a production-only fail-closed gate. Set `BASE_URL` to the deployed URL; it must report a live Stripe key, no demo accounts, complete migrations, and `launch: ready`.
`npm run build` generates Prisma Client before TypeScript runs; after a fresh `npm ci`, run `npm run db:generate` first when typechecking directly. The CI workflow performs this in the correct order and audits production dependencies.

## Database and demo data

The local development fallback uses `data/studio-italia.json`. Production uses PostgreSQL through Prisma. The committed migration is under `prisma/migrations`; apply it with `npm run db:deploy` after setting the deployment `DATABASE_URL`.

Demo seeding is explicitly protected:

```bash
SEED_DEMO_DATA=true npm run db:seed
```

It creates the two demo accounts plus representative phases, documents, appointment, payment, and notification data. Never run it against a launch database containing real users.

## Engineering rules used here

- Keep page rendering, interactive client behavior, API handlers, and repository/database access separate.
- Treat every role boundary as a server-side authorization rule; hiding a link is not security.
- Keep uploaded documents private and validate both declared MIME type and file signature.
- Define appointment slots once in `lib/appointments.ts` so the calendar and server-side booking validation use the same Rome-time rules.
- Give empty collections an explicit next action; never leave a blank column or misleading fallback record on a real user screen.
- Keep profile photos behind the authenticated avatar route; store only the private object key and MIME type in PostgreSQL.
- Link message notifications to their message record so the bell state and sidebar unread badge are cleared together.
- Do not expose service-role, database, session, or payment secrets to browser code.
- Add a regression check when fixing a security or validation bug.
- Commit one coherent change at a time and verify it before pushing to `main`.
