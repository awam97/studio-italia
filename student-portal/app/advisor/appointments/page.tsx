import PortalLayout from "../../components/portal-layout";
import AppointmentActions from "../appointment-actions";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

function formatDate(value: string) { return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value)); }
export default async function AdvisorAppointmentsPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Appointments"><div className="portal-heading"><div><span className="portal-date">YOUR CALENDAR</span><h1>Upcoming appointments</h1><p>Manage consulting calls with assigned students.</p></div></div><section className="portal-card">{workspace.upcomingAppointments.length ? workspace.upcomingAppointments.map((appointment) => <div className="review-row" key={appointment.id}><div><strong>Consulting call</strong><small>{formatDate(appointment.startsAt)} · {workspace.students.find((item) => item.student.id === appointment.studentId)?.student.name ?? "Student"}</small></div><div><span className="status-pill">Booked</span><AppointmentActions appointmentId={appointment.id} /></div></div>) : <p className="empty-state">No upcoming appointments.</p>}</section></PortalLayout>;
}
