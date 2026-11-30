import { NextResponse } from "next/server";
import { getItAdminAdvisors } from "../../../../lib/local-repository";
import { computePlatformStats, loadDashboardSnapshot } from "../../../../lib/dashboard-stats";
import { getSmtpSettings, toPublicSmtpSettings } from "../../../../lib/portal-settings";
import { requireSession } from "../../../../lib/session";

// The IT admin's dashboard numbers and advisor list for the mobile app.
export async function GET() {
  await requireSession("it_admin");
  const [snapshot, advisors, smtp] = await Promise.all([loadDashboardSnapshot(), getItAdminAdvisors(), getSmtpSettings().then(toPublicSmtpSettings).catch(() => null)]);
  const stats = computePlatformStats(snapshot);
  return NextResponse.json({
    stats: { students: stats.students.total, newStudentsThisMonth: stats.students.newThisMonth ?? null, advisors: stats.advisors.total, activeApplications: stats.applications.active, completedApplications: stats.applications.completed, collectedThisMonth: stats.collected.thisMonth, revenueMonths: stats.revenueMonths, documentsToReview: stats.documentsToReview.count, signups: stats.signups ?? null, phases: stats.phases, workload: stats.workload },
    advisors: advisors.map((advisor) => ({ id: advisor.id, name: advisor.name, email: advisor.email, hasPhoto: Boolean(advisor.avatarStorageKey), city: advisor.city ?? "", phone: advisor.phone ?? "", createdAt: advisor.createdAt, studentCount: advisor.studentCount, activeApplicationCount: advisor.activeApplicationCount })),
    emailConfigured: Boolean(smtp?.configured),
  }, { headers: { "Cache-Control": "no-store" } });
}
