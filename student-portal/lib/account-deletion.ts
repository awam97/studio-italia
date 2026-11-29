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
