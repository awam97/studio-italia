import { prisma } from "./prisma";
import { readLocalData, saveLocalData } from "./local-repository";
import { deleteStoredObject } from "./storage";
import { removeMeetEvent } from "./appointment-meet";

// A student deletes their own account (Google Play requires this for apps where people can sign up).
// Everything the portal holds about them goes: profile, photo, applications, documents and their files,
// messages, calls, payment records, notifications and activity. Receipts for card payments stay with
// Stripe, which keeps them as the law requires. Staff accounts are removed by the IT administrator instead.

export type AccountDeletionResult = { deleted: true } | { error: "NOT_FOUND" | "NOT_STUDENT" };

export async function deleteStudentAccount(userId: string): Promise<AccountDeletionResult> {
  if (process.env.NODE_ENV !== "production") return deleteLocalStudent(userId);

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, avatarStorageKey: true } });
  if (!user) return { error: "NOT_FOUND" };
  if (user.role !== "STUDENT") return { error: "NOT_STUDENT" };

  const applications = await prisma.application.findMany({ where: { studentId: userId }, select: { id: true } });
  const applicationIds = applications.map((application) => application.id);
  const documents = await prisma.document.findMany({ where: { OR: [{ applicationId: { in: applicationIds } }, { uploadedById: userId }] }, select: { storageKey: true } });
  const calls = await prisma.appointment.findMany({ where: { OR: [{ applicationId: { in: applicationIds } }, { studentId: userId }], status: "BOOKED", googleEventId: { not: null } }, select: { advisorId: true, googleEventId: true } });

  await prisma.$transaction(async (tx) => {
    await tx.auditLog.deleteMany({ where: { OR: [{ actorId: userId }, { entityId: userId }, { entityId: { in: applicationIds } }] } });
    await tx.message.deleteMany({ where: { OR: [{ applicationId: { in: applicationIds } }, { senderId: userId }, { recipientId: userId }] } });
    await tx.notification.deleteMany({ where: { OR: [{ userId }, { relatedId: { in: applicationIds } }] } });
    await tx.appointment.deleteMany({ where: { OR: [{ applicationId: { in: applicationIds } }, { studentId: userId }] } });
    await tx.document.deleteMany({ where: { OR: [{ applicationId: { in: applicationIds } }, { uploadedById: userId }] } });
    await tx.payment.deleteMany({ where: { applicationId: { in: applicationIds } } });
    await tx.applicationPhase.deleteMany({ where: { applicationId: { in: applicationIds } } });
    await tx.application.deleteMany({ where: { id: { in: applicationIds } } });
    await tx.user.delete({ where: { id: userId } });
  });

  // Files and calendar events live outside the database; a failure here must not bring the account back.
  const keys = [...documents.map((document) => document.storageKey), user.avatarStorageKey].filter((key): key is string => Boolean(key));
  for (const key of keys) await deleteStoredObject(key).catch(() => console.warn("[account-deletion] Could not delete a stored file of a deleted account."));
  for (const call of calls) await removeMeetEvent(call);
  return { deleted: true };
}

async function deleteLocalStudent(userId: string): Promise<AccountDeletionResult> {
  const data = await readLocalData();
  const user = data.users.find((item) => item.id === userId);
  if (!user) return { error: "NOT_FOUND" };
  if (user.role !== "student") return { error: "NOT_STUDENT" };
  const applicationIds = new Set(data.applications.filter((application) => application.studentId === userId).map((application) => application.id));
  const keys = [...data.documents.filter((document) => applicationIds.has(document.applicationId) || document.uploadedById === userId).map((document) => document.storageKey), user.avatarStorageKey].filter((key): key is string => Boolean(key));

  data.users = data.users.filter((item) => item.id !== userId);
  data.applications = data.applications.filter((application) => !applicationIds.has(application.id));
  data.documents = data.documents.filter((document) => !applicationIds.has(document.applicationId) && document.uploadedById !== userId);
  data.notifications = data.notifications.filter((notification) => notification.userId !== userId && !applicationIds.has(notification.relatedId ?? ""));
  data.appointments = data.appointments.filter((appointment) => !applicationIds.has(appointment.applicationId) && appointment.studentId !== userId);
  data.phases = data.phases.filter((phase) => !applicationIds.has(phase.applicationId));
  data.payments = data.payments.filter((payment) => !applicationIds.has(payment.applicationId));
  data.messages = data.messages.filter((message) => !applicationIds.has(message.applicationId) && message.senderId !== userId && message.recipientId !== userId);
  data.auditLogs = data.auditLogs.filter((log) => log.actorId !== userId && log.entityId !== userId && !applicationIds.has(log.entityId));
  data.passwordResetTokens = data.passwordResetTokens?.filter((token) => token.userId !== userId);
  await saveLocalData(data);
  for (const key of keys) await deleteStoredObject(key).catch(() => undefined);
  return { deleted: true };
}

// Staff delete a student, mainly to clear out test accounts. It removes the same data as the student's own
// deletion. An advisor can delete only students who are theirs alone (every application is theirs, or the student
// has none and is assigned to them); the IT admin can delete any student. A student with a paid, processing or
// refunded payment is never deleted this way, so real payment records can't be wiped by mistake.

export type StaffActor = { userId: string; role: "advisor_admin" | "it_admin" };
export type StaffDeletionError = "NOT_FOUND" | "NOT_YOURS" | "HAS_PAYMENTS" | "EMAIL_MISMATCH";
const KEPT_PAYMENT_STATUSES = ["PAID", "PROCESSING", "REFUNDED"];

/** Whether staff may delete this student, and the student's email for the typed confirmation. */
export async function checkStaffStudentDeletion(studentId: string, actor: StaffActor): Promise<{ email: string; name: string } | { error: Exclude<StaffDeletionError, "EMAIL_MISMATCH"> }> {
  if (process.env.NODE_ENV === "production") {
    const student = await prisma.user.findUnique({ where: { id: studentId }, select: { role: true, email: true, name: true, assignedAdvisorId: true, applications: { select: { advisorId: true, payments: { select: { status: true } } } } } });
    if (!student || student.role !== "STUDENT") return { error: "NOT_FOUND" };
    if (actor.role === "advisor_admin" && !ownsAlone(actor.userId, student.assignedAdvisorId, student.applications.map((application) => application.advisorId))) return { error: "NOT_YOURS" };
    if (student.applications.some((application) => application.payments.some((payment) => KEPT_PAYMENT_STATUSES.includes(payment.status)))) return { error: "HAS_PAYMENTS" };
    return { email: student.email, name: student.name };
  }
  const data = await readLocalData();
  const student = data.users.find((user) => user.id === studentId);
  if (!student || student.role !== "student") return { error: "NOT_FOUND" };
  const applications = data.applications.filter((application) => application.studentId === studentId);
  if (actor.role === "advisor_admin" && !ownsAlone(actor.userId, student.assignedAdvisorId ?? null, applications.map((application) => application.advisorId))) return { error: "NOT_YOURS" };
  const applicationIds = new Set(applications.map((application) => application.id));
  if (data.payments.some((payment) => applicationIds.has(payment.applicationId) && KEPT_PAYMENT_STATUSES.includes(payment.status))) return { error: "HAS_PAYMENTS" };
  return { email: student.email, name: student.name };
}

function ownsAlone(advisorId: string, assignedAdvisorId: string | null, applicationAdvisorIds: Array<string | null>) {
  if (applicationAdvisorIds.length) return applicationAdvisorIds.every((id) => id === advisorId);
  return assignedAdvisorId === advisorId;
}

/** Deletes a student for staff after `confirmEmail` matches the student's email. */
export async function deleteStudentByStaff(studentId: string, actor: StaffActor, confirmEmail: string): Promise<{ deleted: true } | { error: StaffDeletionError }> {
  const check = await checkStaffStudentDeletion(studentId, actor);
  if ("error" in check) return check;
  if (confirmEmail.trim().toLowerCase() !== check.email.trim().toLowerCase()) return { error: "EMAIL_MISMATCH" };
  const result = await deleteStudentAccount(studentId);
  if ("error" in result) return { error: "NOT_FOUND" };
  // Keep a trace of who deleted a student, without their personal details.
  if (process.env.NODE_ENV === "production") {
    await prisma.auditLog.create({ data: { actorId: actor.userId, action: "STUDENT_DELETED", entity: "User", entityId: studentId } }).catch(() => undefined);
  } else {
    const data = await readLocalData();
    data.auditLogs.push({ id: `audit-${crypto.randomUUID()}`, actorId: actor.userId, action: "STUDENT_DELETED", entity: "User", entityId: studentId, createdAt: new Date().toISOString() });
    await saveLocalData(data);
  }
  return { deleted: true };
}
