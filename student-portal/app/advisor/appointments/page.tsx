import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import AdvisorCalendar from "./advisor-calendar";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorAppointmentsPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const appointments = workspace.upcomingAppointments.map((appointment) => ({ id: appointment.id, startsAt: appointment.startsAt, endsAt: appointment.endsAt, studentName: workspace.students.find((item) => item.student.id === appointment.studentId)?.student.name ?? "Student" }));
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Appointments"><div className="portal-heading"><div><span className="portal-date">YOUR CALENDAR</span><h1>Upcoming appointments</h1><p>Review your consulting schedule and open a day for details.</p></div></div>{appointments.length ? <AdvisorCalendar appointments={appointments} /> : <EmptyStateCard eyebrow="YOUR CALENDAR" title="No upcoming appointments" description="Booked consulting calls will appear on this calendar when students reserve a slot." actionHref="/advisor/students" actionLabel="View students" />}</PortalLayout>;
}
