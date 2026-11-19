import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { canAdvisorManagePayment, getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import PaymentManager from "./payment-manager";

export default async function AdvisorPaymentsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const params = await searchParams;
  const requestedId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const applications = workspace.students.map((item) => ({
    id: item.application.id,
    title: item.application.title,
    studentName: item.student.name,
    studentEmail: item.student.email,
    phases: item.phases.map((phase) => ({ id: phase.id, name: phase.name })),
    payments: item.payments.map((payment) => ({ id: payment.id, phaseId: payment.phaseId, amountCents: payment.amountCents, currency: payment.currency, status: payment.status, advisorNote: payment.advisorNote ?? "", createdAt: payment.createdAt, canManage: canAdvisorManagePayment(payment) })),
  }));
  const selected = applications.find((application) => application.id === requestedId) ?? applications[0];
  const studentCount = new Set(applications.map((application) => application.studentEmail)).size;
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Payments" counts={{ Students: studentCount }}>
    <div className="portal-heading"><div><span className="portal-date">PAYMENT RECORDS</span><h1>Student payments</h1><p>Review payments by application and correct unpaid records.</p></div><span className="status-pill">{applications.reduce((count, application) => count + application.payments.length, 0)} records</span></div>
    {selected ? <div className="phase-management-layout">
      <section className="portal-card phase-application-card"><div className="card-heading"><div><span className="phase-eyebrow">ASSIGNED APPLICATIONS</span><h2>Choose a student</h2></div></div><div className="phase-application-list">
        {applications.map((application) => <a className={`phase-application-link ${application.id === selected.id ? "active" : ""}`} href={`/advisor/payments?applicationId=${encodeURIComponent(application.id)}`} key={application.id}><span className="avatar small-avatar">{application.studentName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span><span><strong>{application.studentName}</strong><small>{application.title}</small><em>{application.payments.length} payment{application.payments.length === 1 ? "" : "s"}</em></span></a>)}
      </div></section>
      <PaymentManager key={selected.id} application={selected} />
    </div> : <EmptyStateCard eyebrow="PAYMENT RECORDS" title="No assigned applications" description="Student applications and their payments will appear here when they are assigned to you." />}
  </PortalLayout>;
}
