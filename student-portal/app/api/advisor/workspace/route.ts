import { NextResponse } from "next/server";
import { canAdvisorManagePayment, getAdvisorStudentsWithoutApplication, getAdvisorWorkspace, getStandardPhasePrices } from "../../../../lib/local-repository";
import { computeAdvisorStats, loadDashboardSnapshot } from "../../../../lib/dashboard-stats";
import { getGoogleConnection, isGoogleMeetConfigured } from "../../../../lib/google-calendar";
import { requireSession } from "../../../../lib/session";

// Everything the mobile app's advisor screens show, in one request: the advisor's students with their
// phases, documents and payments, upcoming calls, students without an application, prices and dashboard numbers.
export async function GET() {
  const session = await requireSession("advisor_admin");
  const [workspace, notStarted, prices, snapshot, connection] = await Promise.all([
    getAdvisorWorkspace(session.userId),
    getAdvisorStudentsWithoutApplication(session.userId),
    getStandardPhasePrices().catch(() => []),
    loadDashboardSnapshot(session.userId),
    getGoogleConnection(session.userId).catch(() => null),
  ]);
  const stats = computeAdvisorStats(snapshot, session.userId);
  const nameOf = (applicationId: string, studentId: string) => (workspace.students.find((item) => item.application.id === applicationId) ?? workspace.students.find((item) => item.student.id === studentId))?.student.name ?? "Student";
  return NextResponse.json({
    students: workspace.students.map(({ student, application, phases, documents, payments }) => ({
      student: { id: student.id, name: student.name, email: student.email },
      application: { id: application.id, title: application.title, status: application.status, university: application.university ?? "", programme: application.programme ?? "", studyType: application.studyType ?? "", applicationDate: application.applicationDate ?? "", progress: application.progress },
      phases: phases.map((phase) => ({ id: phase.id, name: phase.name, order: phase.order, status: phase.status, priceCents: phase.priceCents })),
      documents: documents.map((document) => ({ id: document.id, name: document.name, status: document.status, mimeType: document.mimeType ?? "", hasFile: Boolean(document.storageKey), advisorNote: document.advisorNote ?? "" })),
      payments: payments.map((payment) => ({ id: payment.id, phaseId: payment.phaseId ?? "", amountCents: payment.amountCents, currency: payment.currency, status: payment.status, advisorNote: payment.advisorNote ?? "", createdAt: payment.createdAt, paidAt: payment.paidAt ?? null, canManage: canAdvisorManagePayment(payment) })),
    })),
    notStarted: notStarted.map((student) => ({ id: student.id, name: student.name, email: student.email })),
    appointments: workspace.upcomingAppointments.map((appointment) => ({ id: appointment.id, applicationId: appointment.applicationId, studentId: appointment.studentId, studentName: nameOf(appointment.applicationId, appointment.studentId), startsAt: appointment.startsAt, endsAt: appointment.endsAt, meetingUrl: appointment.meetingUrl ?? "" })),
    prices: prices.map((phase) => ({ order: phase.order, name: phase.name, priceCents: phase.priceCents })),
    stats: { collectedThisMonth: stats.collected.thisMonth, monthName: stats.collected.monthName, unread: stats.unread.count, toCollect: stats.revenue.toCollect, toCollectCount: stats.revenue.toCollectCount, revenueMonths: stats.revenue.months, phases: stats.phases, completed: stats.completed, paused: stats.paused },
    google: { configured: isGoogleMeetConfigured(), connected: Boolean(connection && !connection.needsReconnect), email: connection?.googleEmail ?? "", needsReconnect: Boolean(connection?.needsReconnect) },
  }, { headers: { "Cache-Control": "no-store" } });
}
