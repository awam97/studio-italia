import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { buildConsultationCalendar, getNextAvailableDate } from "../../../lib/appointments";
import { getAdvisorBookedAppointments, getStudentAppointments, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import AppointmentList from "./appointment-list";
import AppointmentPicker from "./appointment-picker";

export default async function AppointmentsPage() {
  const session = await requireSession("student");
  const [appointments, overview] = await Promise.all([getStudentAppointments(session.userId), getStudentOverview(session.userId)]);
  const name = overview?.student?.name ?? "Student";
  const bookedAdvisorAppointments = overview?.advisor ? await getAdvisorBookedAppointments(overview.advisor.id) : [];
  const calendar = buildConsultationCalendar(getNextAvailableDate(), bookedAdvisorAppointments);
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Appointments"><div className="portal-heading"><div><span className="portal-date">ADVISOR AVAILABILITY</span><h1>Book a consulting call</h1><p>Choose a time with your assigned advisor.</p></div><span className="status-pill">Europe/Rome · CET</span></div>{overview?.application && overview.advisor ? <><section className="portal-card booked-card"><div className="card-heading"><div><span className="phase-eyebrow">YOUR SCHEDULE</span><h2>Booked appointments</h2></div></div><AppointmentList initialAppointments={appointments} /></section><section id="availability"><AppointmentPicker calendar={calendar} /></section><p className="appointment-note">Cancellation is free up to 24 hours before your call. Your confirmed appointment will remain available in your schedule.</p></> : <EmptyStateCard eyebrow="ADVISOR AVAILABILITY" title="Your advisor has not been assigned yet" description="Appointments will become available after your advisor creates the application." actionHref="/student/messages" actionLabel="Message advisor" />}</PortalLayout>;
}
