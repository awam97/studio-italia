// Everything an advisor's student profile page shows about one student: personal details,
// every application the advisor manages for them (archived ones too), calls and messages.
// Returns null when the student is not assigned to this advisor, so advisors only see their own students.
import { getAdvisorConversations, getAdvisorPastAppointments, getAdvisorStudentsWithoutApplication, getAdvisorWorkspace, getLocalUser } from "./local-repository";

export async function getAdvisorStudentProfile(advisorId: string, studentId: string) {
  const [workspace, notStarted, past, conversations] = await Promise.all([
    getAdvisorWorkspace(advisorId, { includeArchived: true }),
    getAdvisorStudentsWithoutApplication(advisorId),
    getAdvisorPastAppointments(advisorId, 365),
    getAdvisorConversations(advisorId),
  ]);
  const applications = workspace.students.filter((item) => item.student.id === studentId)
    // Active applications first, then the most advanced.
    .sort((left, right) => Number(Boolean(left.application.archivedAt)) - Number(Boolean(right.application.archivedAt)) || right.application.progress - left.application.progress);
  if (!applications.length && !notStarted.some((student) => student.id === studentId)) return null;
  const student = await getLocalUser(studentId);
  if (!student) return null;
  const upcoming = workspace.upcomingAppointments.filter((appointment) => appointment.studentId === studentId);
  const pastCalls = past.filter((appointment) => appointment.studentId === studentId);
  const messages = conversations.find((conversation) => conversation.studentId === studentId)?.messages ?? [];
  return {
    student: { id: student.id, name: student.name, email: student.email, phone: student.phone, city: student.city, dateOfBirth: student.dateOfBirth, hasPhoto: Boolean(student.avatarStorageKey) },
    applications,
    upcomingCalls: upcoming.map((appointment) => ({ id: appointment.id, applicationId: appointment.applicationId, startsAt: appointment.startsAt, endsAt: appointment.endsAt, status: appointment.status as string, meetingUrl: appointment.meetingUrl })),
    pastCalls: pastCalls.map((appointment) => ({ id: appointment.id, applicationId: appointment.applicationId, startsAt: appointment.startsAt, endsAt: appointment.endsAt, status: appointment.status as string, meetingUrl: appointment.meetingUrl })),
    messages,
  };
}

/** Whole years between a YYYY-MM-DD birth date and today, or undefined for a missing or invalid date. */
export function ageFrom(dateOfBirth?: string, today = new Date()) {
  if (!dateOfBirth) return undefined;
  const birth = new Date(`${dateOfBirth.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(birth.getTime())) return undefined;
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday = today.getUTCMonth() < birth.getUTCMonth() || (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 && age < 130 ? age : undefined;
}
