import { NextResponse } from "next/server";
import { getEnvironmentIssues } from "../../../lib/environment";
import { prisma } from "../../../lib/prisma";

export async function GET() {
  const issues = getEnvironmentIssues();
  let database: "passed" | "failed" = "passed";
  if (process.env.NODE_ENV === "production" && issues.length === 0) {
    try { await prisma.$queryRaw`SELECT 1`; } catch { database = "failed"; }
  }
  if (database === "failed") issues.push("Database connection failed");
  return NextResponse.json({
    service: "studio-italia-student-portal",
    status: issues.length ? "degraded" : "ok",
    phase: "launch-readiness",
    checks: { environment: issues.length ? "failed" : "passed", database },
    issues: process.env.NODE_ENV === "production" ? issues : [],
  }, { status: issues.length ? 503 : 200 });
}
