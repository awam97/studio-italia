import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getNextAvailableDate } from "../../../lib/appointments";
import { isGoogleMeetConfigured } from "../../../lib/google-calendar";
import { getAdvisorBookedAppointments, getLocalUser, getStudentAppointments, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { initialsOf } from "../../../lib/phase-display";
import AppointmentList from "./appointment-list";
import AppointmentPicker from "./appointment-picker";
import { ModalButton } from "../../components/compact-ui";
import { getTranslator } from "../../../lib/i18n/server";

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const t = await getTranslator();
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [appointments, overview, profile] = await Promise.all([getStudentAppointments(session.userId, applicationId), getStudentOverview(session.userId, applicationId), getLocalUser(session.userId)]);
  const name = overview?.student?.name ?? profile?.name ?? t("Student");
  const bookedAdvisorAppointments = overview?.advisor ? await getAdvisorBookedAppointments(overview.advisor.id) : [];
  const studentBookedAppointments = await getStudentAppointments(session.userId);
  const blockedAppointments = [...bookedAdvisorAppointments, ...studentBookedAppointments];
  const initialDate = getNextAvailableDate();
  const advisorName = overview?.advisor?.name;
  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="Appointments" applications={overview?.applications} applicationId={overview?.application?.id}>
    {overview?.application && overview.advisor ? <>
      <div className="portal-heading">
        <h1>{t("Calls")}{appointments.length ? <span className="heading-count">{t("{count} booked", { count: appointments.length })}</span> : null}</h1>
        <ModalButton className="primary-button" icon="plus" label={t("Book a call")} title={t("Book a 30-minute call")} wide><AppointmentPicker initialDate={initialDate.toISOString()} bookedAppointments={blockedAppointments} applicationId={overview.application.id} /></ModalButton>
      </div>
      <AppointmentList initialAppointments={appointments} advisorName={advisorName} meetEnabled={isGoogleMeetConfigured()} />
    </> : <EmptyStateCard icon="appointments" title={t("Your advisor has not been assigned yet")} description={t("Start an application to book a call with your advisor.")} actionHref="/student/applications/new" actionLabel={t("Start an application")} />}
  </PortalLayout>;
}
