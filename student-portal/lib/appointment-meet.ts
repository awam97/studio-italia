import { createMeetEvent, deleteMeetEvent, getGoogleConnection } from "./google-calendar";
import { prisma } from "./prisma";

// Glue between booked calls and Google Meet: creates the Calendar event with a
// Meet link when a call is booked, removes it when the call is cancelled, and
// tells the student and advisor (in the portal and by email) where to join.

type CallDetails = { id: string; studentId: string; advisorId: string; startsAt: string; endsAt: string; meetingUrl?: string; googleEventId?: string; studentName: string; studentEmail: string; advisorName: string; advisorEmail: string; applicationTitle: string };
type NewNotification = { userId: string; title: string; message: string };

const MEET_LINK_PREFIX = "Join on Google Meet:";

export function formatCallTime(startsAt: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(startsAt));
}

/** Finds the Meet link a notification message carries, if any. */
export function findMeetLink(message: string) {
  return message.match(/https:\/\/meet\.google\.com\/[a-z0-9-]+/i)?.[0];
}

async function loadCall(appointmentId: string): Promise<CallDetails | null> {
  if (process.env.NODE_ENV === "production") {
    const row = await prisma.appointment.findUnique({ where: { id: appointmentId }, include: { student: { select: { name: true, email: true } }, advisor: { select: { name: true, email: true } }, application: { select: { title: true, destination: true } } } });
    if (!row) return null;
    return { id: row.id, studentId: row.studentId, advisorId: row.advisorId, startsAt: row.startsAt.toISOString(), endsAt: row.endsAt.toISOString(), meetingUrl: row.meetingUrl ?? undefined, googleEventId: row.googleEventId ?? undefined, studentName: row.student.name, studentEmail: row.student.email, advisorName: row.advisor.name, advisorEmail: row.advisor.email, applicationTitle: row.application.title?.trim() || `${row.application.destination} study application` };
  }
  const { readLocalData } = await import("./local-repository");
  const data = await readLocalData();
  const row = data.appointments.find((item) => item.id === appointmentId);
  if (!row) return null;
  const student = data.users.find((user) => user.id === row.studentId);
  const advisor = data.users.find((user) => user.id === row.advisorId);
  const application = data.applications.find((item) => item.id === row.applicationId);
  return { ...row, studentName: student?.name ?? "Student", studentEmail: student?.email ?? "", advisorName: advisor?.name ?? "Your advisor", advisorEmail: advisor?.email ?? "", applicationTitle: application?.title?.trim() || `${application?.destination ?? "Study"} application` };
}

async function saveMeetLink(appointmentId: string, meetingUrl: string, googleEventId: string) {
  if (process.env.NODE_ENV === "production") {
    await prisma.appointment.update({ where: { id: appointmentId }, data: { meetingUrl, googleEventId } });
    return;
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  const appointment = data.appointments.find((item) => item.id === appointmentId);
  if (!appointment) return;
  appointment.meetingUrl = meetingUrl;
  appointment.googleEventId = googleEventId;
  await saveLocalData(data);
}

async function notify(items: NewNotification[]) {
  if (!items.length) return;
  if (process.env.NODE_ENV === "production") {
    // One create per row so the email extension in lib/prisma.ts sends each one.
    for (const item of items) await prisma.notification.create({ data: { ...item, relatedType: "Appointment" } });
    return;
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  items.forEach((item, index) => data.notifications.push({ id: `notification-${Date.now()}-${index}`, ...item, read: false, relatedType: "Appointment" }));
  await saveLocalData(data);
}

/** Creates the Meet event for a call when the advisor has connected Google. Returns the link, or null. */
async function createMeetFor(call: CallDetails) {
  if (call.meetingUrl) return call.meetingUrl;
  const created = await createMeetEvent({
    advisorId: call.advisorId,
    requestId: `studio-italia-${call.id}`.slice(0, 60),
    startsAt: call.startsAt,
    endsAt: call.endsAt,
    summary: `Studio Italia call: ${call.studentName}`,
    description: `Consulting call between ${call.advisorName} and ${call.studentName} about ${call.applicationTitle}.\n\nBooked through the Studio Italia portal.`,
    attendeeEmails: [call.studentEmail],
  }).catch((error) => { console.error("[google] Could not create the Meet link:", error); return null; });
  if (!created) return null;
  await saveMeetLink(call.id, created.meetingUrl, created.eventId);
  return created.meetingUrl;
}

/** Runs after a call is booked: adds a Meet link if possible, then notifies both people. */
export async function announceBookedCall(appointmentId: string, bookedBy: "student" | "advisor" = "student") {
  const call = await loadCall(appointmentId);
  if (!call) return null;
  const meetingUrl = await createMeetFor(call);
  const when = formatCallTime(call.startsAt);
  const connection = meetingUrl ? null : await getGoogleConnection(call.advisorId);
  const advisorHint = meetingUrl ? ` ${MEET_LINK_PREFIX} ${meetingUrl}` : connection?.needsReconnect ? " Reconnect your Google account on Calls to add Google Meet links again." : connection ? " The Google Meet link could not be created; add it from Calls." : " Connect your Google account on Calls to add Google Meet links automatically.";
  const studentHint = meetingUrl ? ` ${MEET_LINK_PREFIX} ${meetingUrl}` : " Your advisor will share how to join.";
  await notify(bookedBy === "advisor" ? [
    // The advisor scheduled it themselves, so only the student needs to hear about it.
    { userId: call.studentId, title: "Call scheduled", message: `${call.advisorName} scheduled a call with you on ${when} (Rome time).${studentHint}` },
  ] : [
    { userId: call.advisorId, title: "Appointment booked", message: `${call.studentName} booked a call on ${when} (Rome time).${advisorHint}` },
    { userId: call.studentId, title: "Call confirmed", message: `Your call with ${call.advisorName} on ${when} (Rome time) is confirmed.${studentHint}` },
  ]);
  return meetingUrl;
}

/** Adds a Meet link to one existing call (the advisor's "Add Meet link" button) and tells the student. */
export async function addMeetLinkToCall(appointmentId: string, notifyStudent = true) {
  const call = await loadCall(appointmentId);
  if (!call) return null;
  if (call.meetingUrl) return call.meetingUrl;
  const meetingUrl = await createMeetFor(call);
  if (meetingUrl && notifyStudent) await notify([{ userId: call.studentId, title: "Google Meet link added", message: `Your call with ${call.advisorName} on ${formatCallTime(call.startsAt)} (Rome time) now has a video link. ${MEET_LINK_PREFIX} ${meetingUrl}` }]);
  return meetingUrl;
}

/** After an advisor connects Google, gives their upcoming calls a Meet link. */
export async function addMeetLinksToUpcomingCalls(advisorId: string, limit = 25) {
  let ids: string[];
  if (process.env.NODE_ENV === "production") {
    ids = (await prisma.appointment.findMany({ where: { advisorId, status: "BOOKED", meetingUrl: null, endsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" }, take: limit, select: { id: true } })).map((row) => row.id);
  } else {
    const { readLocalData } = await import("./local-repository");
    ids = (await readLocalData()).appointments.filter((item) => item.advisorId === advisorId && item.status === "BOOKED" && !item.meetingUrl && new Date(item.endsAt).getTime() > Date.now()).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, limit).map((item) => item.id);
  }
  let added = 0;
  for (const id of ids) if (await addMeetLinkToCall(id)) added += 1;
  return { added, total: ids.length };
}

/** Removes the Calendar event of a cancelled call from the advisor's Google Calendar. */
export async function removeMeetEvent(appointment: { advisorId: string; googleEventId?: string | null }) {
  if (!appointment.googleEventId) return;
  const removed = await deleteMeetEvent(appointment.advisorId, appointment.googleEventId).catch(() => false);
  if (!removed) console.warn("[google] Could not remove the Calendar event of a cancelled call; the advisor can delete it in Google Calendar.");
}
