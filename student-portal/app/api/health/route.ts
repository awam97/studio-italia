import { NextResponse } from "next/server";
import { getEnvironmentIssues } from "../../../lib/environment";

export function GET() {
  const issues = getEnvironmentIssues();
  return NextResponse.json({
    service: "studio-italia-student-portal",
    status: issues.length ? "degraded" : "ok",
    phase: "launch-readiness",
    checks: { environment: issues.length ? "failed" : "passed" },
    issues: process.env.NODE_ENV === "production" ? issues : [],
  }, { status: issues.length ? 503 : 200 });
}
