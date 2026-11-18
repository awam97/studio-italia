import { NextResponse } from "next/server";
import { getEnvironmentIssues } from "../../../lib/environment";
import { getConfiguredStripeSecretKey } from "../../../lib/payments";
import { prisma } from "../../../lib/prisma";

export async function GET() {
  const issues = getEnvironmentIssues();
  const stripeSecret = getConfiguredStripeSecretKey();
  const payments = stripeSecret?.startsWith("sk_live_") ? "live" : stripeSecret?.startsWith("sk_test_") ? "test" : "disabled";
  let database: "passed" | "failed" = "passed";
  if (process.env.NODE_ENV === "production") {
    try {
      await prisma.$queryRaw`SELECT 1`;
      const latestTable = await prisma.$queryRaw<Array<{ exists: boolean }>>`SELECT to_regclass('public."Message"') IS NOT NULL AS "exists"`;
      if (!latestTable[0]?.exists) issues.push("Database migrations are incomplete; apply the committed Prisma migrations");
    } catch { database = "failed"; }
  }
  if (database === "failed") issues.push("Database connection failed");
  return NextResponse.json({
    service: "studio-italia-student-portal",
    status: issues.length ? "degraded" : "ok",
    phase: "launch-readiness",
    checks: { environment: issues.length ? "failed" : "passed", database, payments },
    issues: process.env.NODE_ENV === "production" ? issues : [],
  }, { status: issues.length ? 503 : 200 });
}
