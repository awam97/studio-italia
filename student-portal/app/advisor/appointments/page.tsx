import PortalLayout from "../../components/portal-layout";
import AdvisorCalendar from "./advisor-calendar";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";

export default async function AdvisorAppointmentsPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const appointments = workspace.upcomingAppointments.map((appointment) => {
    const item = workspace.students.find((candidate) => candidate.application.id === appointment.applicationId) ?? workspace.students.find((candidate) => candidate.student.id === appointment.studentId);
    return { id: appointment.id, startsAt: appointment.startsAt, endsAt: appointment.endsAt, studentName: item?.student.name ?? "Student", applicationTitle: item?.application.title ?? "Application" };
  });
  return <PortalLayout role="advisor" name={name} initials={initialsOf(name)} active="Appointments" counts={{ Documents: workspace.pendingDocuments.length }}>
    <div className="portal-heading"><h1>Calls{appointments.length ? <span className="heading-count">{appointments.length} booked</span> : null}</h1><span className="heading-meta">Times in Europe/Rome</span></div>
    <AdvisorCalendar appointments={appointments} />
  </PortalLayout>;
}
