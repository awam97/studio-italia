import PortalLayout from "../../components/portal-layout";
import AdvisorCalendar from "./advisor-calendar";
import GoogleMeetConnect from "./google-meet-connect";
import { getGoogleConnection, isGoogleMeetConfigured } from "../../../lib/google-calendar";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";

export default async function AdvisorAppointmentsPage({ searchParams }: { searchParams: Promise<{ google?: string | string[]; added?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const t = await getTranslator();
  const params = await searchParams;
  const [workspace, user, connection] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getGoogleConnection(session.userId)]);
  const name = user?.name ?? t("Advisor");
  const meetConfigured = isGoogleMeetConfigured();
  const appointments = workspace.upcomingAppointments.map((appointment) => {
    const item = workspace.students.find((candidate) => candidate.application.id === appointment.applicationId) ?? workspace.students.find((candidate) => candidate.student.id === appointment.studentId);
    return { id: appointment.id, startsAt: appointment.startsAt, endsAt: appointment.endsAt, meetingUrl: appointment.meetingUrl, studentName: item?.student.name ?? t("Student"), applicationTitle: item?.application.title ?? t("Application") };
  });
  const googleStatus = typeof params.google === "string" ? params.google : undefined;
  const added = typeof params.added === "string" ? Number(params.added) || 0 : 0;
  return <PortalLayout role="advisor" name={name} initials={initialsOf(name)} active="Appointments" counts={{ Documents: workspace.pendingDocuments.length }}>
    <div className="portal-heading"><h1>{t("Calls")}{appointments.length ? <span className="heading-count">{t("Booked: {count}", { count: appointments.length })}</span> : null}</h1><div className="portal-heading-actions"><span className="heading-meta">{t("Times in Rome time")}</span>{meetConfigured || googleStatus ? <GoogleMeetConnect connection={connection ? { googleEmail: connection.googleEmail, needsReconnect: connection.needsReconnect } : null} status={googleStatus} added={added} /> : null}</div></div>
    <AdvisorCalendar appointments={appointments} canAddMeet={meetConfigured && Boolean(connection && !connection.needsReconnect)} />
  </PortalLayout>;
}
