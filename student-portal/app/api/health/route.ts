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
      const latestTable = await prisma.$queryRaw<Array<{ exists: boolean }>>`SELECT to_regclass('public."Message"') IS NOT NULL AS "exists"`;
      if (!latestTable[0]?.exists) issues.push("Database migrations are incomplete; apply the committed Prisma migrations");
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
