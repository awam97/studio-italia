import { NextResponse } from "next/server";
import { getEnvironmentIssues } from "../../../lib/environment";
import { getConfiguredStripeSecretKey } from "../../../lib/payments";
import { prisma } from "../../../lib/prisma";

export async function GET() {
  const production = process.env.NODE_ENV === "production";
  const issues = getEnvironmentIssues();
  const stripeSecret = getConfiguredStripeSecretKey();
  const payments = stripeSecret?.startsWith("sk_live_") ? "live" : stripeSecret?.startsWith("sk_test_") ? "test" : "disabled";
  let database: "passed" | "failed" = "passed";
  let demoAccounts: "present" | "not-detected" | "unknown" = "unknown";
  if (production) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      const latestSchema = await prisma.$queryRaw<Array<{ complete: boolean }>>`SELECT to_regclass('public."Message"') IS NOT NULL AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'avatarStorageKey') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'dateOfBirth') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'city') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'phone') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Notification' AND column_name = 'relatedId') AS "complete"`;
      if (!latestSchema[0]?.complete) issues.push("Database migrations are incomplete; apply the committed Prisma migrations");
      const applicationSchema = await prisma.$queryRaw<Array<{ complete: boolean }>>`SELECT to_regclass('public."StandardPhase"') IS NOT NULL AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Application' AND column_name = 'country') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Application' AND column_name = 'university') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Application' AND column_name = 'applicationDate') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Application' AND column_name = 'studyType') AND EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'ApplicationPhase_one_current_per_application_idx') AS "complete"`;
      if (!applicationSchema[0]?.complete) issues.push("Application detail or phase invariant migrations are incomplete");
      const demoCount = await prisma.user.count({ where: { email: { in: ["student@studio-italia.local", "advisor@studio-italia.local"] } } });
      demoAccounts = demoCount ? "present" : "not-detected";
    } catch { database = "failed"; }
  }
  if (database === "failed") issues.push("Database connection failed");
  const launchIssues = production ? [...issues] : [];
  if (production && demoAccounts === "present") launchIssues.push("Demo accounts must be removed before launch");
  if (production && payments !== "live") launchIssues.push("Stripe payments must use a live key before launch");
  const launch = production ? (launchIssues.length ? "blocked" : "ready") : "not-evaluated";
  return NextResponse.json({
    service: "studio-italia-student-portal",
    status: issues.length ? "degraded" : "ok",
    phase: "launch-readiness",
    checks: { environment: issues.length ? "failed" : "passed", database, payments, demoAccounts, launch },
    issues: production ? issues : [],
    launchIssues: production ? launchIssues : [],
  }, { status: issues.length ? 503 : 200 });
}
