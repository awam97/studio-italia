import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { canAdvisorManagePayment, getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";
import PaymentManager from "./payment-manager";
import StudentPicker from "./student-picker";

export default async function AdvisorPaymentsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[]; studentId?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const t = await getTranslator();
  const params = await searchParams;
  const requestedId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const requestedStudent = typeof params.studentId === "string" ? params.studentId : undefined;
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? t("Advisor");
  const applications = workspace.students.map((item) => ({
    id: item.application.id,
    title: item.application.title,
    studentId: item.student.id,
    studentName: item.student.name,
    studentEmail: item.student.email,
    phases: item.phases.map((phase) => ({ id: phase.id, name: phase.name, order: phase.order, status: phase.status, priceCents: phase.priceCents, priceShared: phase.priceShared })),
    payments: item.payments.map((payment) => ({ id: payment.id, phaseId: payment.phaseId ?? "", amountCents: payment.amountCents, currency: payment.currency, status: payment.status, advisorNote: payment.advisorNote ?? "", createdAt: payment.createdAt, paidAt: payment.paidAt, canManage: canAdvisorManagePayment(payment) })),
  }));
  const selected = applications.find((application) => application.id === requestedId) ?? applications.find((application) => application.studentId === requestedStudent) ?? applications[0];
  const studentCount = new Set(applications.map((application) => application.studentId)).size;
  return <PortalLayout role="advisor" name={name} initials={initialsOf(name)} active="Payments" counts={{ Students: studentCount, Documents: workspace.pendingDocuments.length }}>
    <div className="portal-heading"><h1>{t("Student payments")}</h1></div>
    {selected ? <div className="advisor-payments-layout">
      <StudentPicker selectedId={selected.id} applications={applications.map((application) => ({ id: application.id, title: application.title, studentName: application.studentName, initials: initialsOf(application.studentName), processing: application.payments.some((payment) => payment.status === "PROCESSING") }))} />
      <PaymentManager key={selected.id} application={selected} />
    </div> : <EmptyStateCard icon="payments" title={t("No assigned applications")} description={t("Student applications and their payments will appear here when they are assigned to you.")} />}
  </PortalLayout>;
}
