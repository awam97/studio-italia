import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getNextAvailableDate } from "../../../lib/appointments";
import { getAdvisorBookedAppointments, getLocalUser, getStudentAppointments, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import AppointmentList from "./appointment-list";
import AppointmentPicker from "./appointment-picker";

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [appointments, overview, profile] = await Promise.all([getStudentAppointments(session.userId, applicationId), getStudentOverview(session.userId, applicationId), getLocalUser(session.userId)]);
  const name = overview?.student?.name ?? profile?.name ?? "Student";
  const bookedAdvisorAppointments = overview?.advisor ? await getAdvisorBookedAppointments(overview.advisor.id) : [];
  const studentBookedAppointments = await getStudentAppointments(session.userId);
  const blockedAppointments = [...bookedAdvisorAppointments, ...studentBookedAppointments];
  const initialDate = getNextAvailableDate();
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Appointments" applications={overview?.applications} applicationId={overview?.application?.id}><div className="portal-heading"><div><span className="portal-date">ADVISOR AVAILABILITY</span><h1>Book a consulting call</h1><p>Choose a time with your assigned advisor.</p></div><span className="status-pill">Europe/Rome · CET</span></div>{overview?.application && overview.advisor ? <><section className="portal-card booked-card"><div className="card-heading"><div><span className="phase-eyebrow">YOUR SCHEDULE</span><h2>{overview.application.title}</h2></div></div><AppointmentList initialAppointments={appointments} /></section><section id="availability"><AppointmentPicker initialDate={initialDate.toISOString()} bookedAppointments={blockedAppointments} applicationId={overview.application.id} /></section><p className="appointment-note">Cancellation is free up to 24 hours before your call. Your confirmed appointment will remain available in your schedule.</p></> : <EmptyStateCard eyebrow="ADVISOR AVAILABILITY" title="Your advisor has not been assigned yet" description="Appointments will become available after your advisor creates the application." actionHref="/student/messages" actionLabel="Message advisor" />}</PortalLayout>;
}
