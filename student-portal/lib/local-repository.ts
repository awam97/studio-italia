import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type LocalRole = "student" | "advisor_admin";

export type LocalData = {
  users: Array<{ id: string; name: string; email: string; role: LocalRole }>;
  applications: Array<{ id: string; studentId: string; advisorId: string; status: string; destination: string; progress: number }>;
  documents: Array<{ id: string; applicationId: string; uploadedById?: string; name: string; storageKey?: string; mimeType?: string; sizeBytes?: number; status: string; advisorNote?: string }>;
  notifications: Array<{ id: string; userId: string; title: string; message: string; read: boolean }>;
  appointments: Array<{ id: string; applicationId: string; studentId: string; advisorId: string; startsAt: string; endsAt: string; status: "BOOKED" | "CANCELLED" | "COMPLETED" }>;
  phases: Array<{ id: string; applicationId: string; name: string; order: number; status: "LOCKED" | "CURRENT" | "COMPLETED"; priceCents: number }>;
  payments: Array<{ id: string; applicationId: string; phaseId: string; amountCents: number; currency: string; status: "REQUIRES_PAYMENT" | "PROCESSING" | "PAID" | "FAILED" | "REFUNDED"; createdAt: string; paidAt?: string }>;
  auditLogs: Array<{ id: string; actorId: string; action: string; entity: string; entityId: string; createdAt: string }>;
};

const dataFile = path.join(process.cwd(), "data", "studio-italia.json");

export async function readLocalData(): Promise<LocalData> {
  const contents = await readFile(dataFile, "utf8");
  return JSON.parse(contents) as LocalData;
}

export async function saveLocalData(data: LocalData): Promise<void> {
  await writeFile(dataFile, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export async function getStudentOverview(studentId: string) {
  const data = await readLocalData();
  const application = data.applications.find((item) => item.studentId === studentId);

  if (!application) return null;

  return {
    student: data.users.find((user) => user.id === studentId) ?? null,
    application,
    documents: data.documents.filter((document) => document.applicationId === application.id),
    notifications: data.notifications.filter((notification) => notification.userId === studentId),
  };
}

export async function getStudentApplication(studentId: string) {
  const data = await readLocalData();
  return data.applications.find((item) => item.studentId === studentId) ?? null;
}

export async function getLocalUser(userId: string) {
  const data = await readLocalData();
  return data.users.find((user) => user.id === userId) ?? null;
}

export async function getDocumentAccess(documentId: string, userId: string, role: LocalRole) {
  const data = await readLocalData();
  const document = data.documents.find((item) => item.id === documentId);
  if (!document) return null;
  if (role === "advisor_admin") return document;
  const application = data.applications.find((item) => item.id === document.applicationId);
  return application?.studentId === userId ? document : null;
}

export async function getAdvisorStudents() {
  const data = await readLocalData();
  return data.users.filter((user) => user.role === "student").map((student) => ({
    student,
    applications: data.applications.filter((application) => application.studentId === student.id),
    documents: data.documents.filter((document) => data.applications.some((application) => application.id === document.applicationId && application.studentId === student.id)),
  }));
}

export async function getAdvisorWorkspace() {
  const data = await readLocalData();
  const students = data.users.filter((user) => user.role === "student").map((student) => {
    const application = data.applications.find((item) => item.studentId === student.id);
    const documents = data.documents.filter((document) => document.applicationId === application?.id);
    const payments = data.payments.filter((payment) => payment.applicationId === application?.id);
    return { student, application, documents, payments };
  });
  return {
    students,
    pendingDocuments: data.documents.filter((document) => document.status === "PENDING_REVIEW"),
    upcomingAppointments: data.appointments.filter((appointment) => appointment.status === "BOOKED").sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    notifications: data.notifications.filter((notification) => notification.userId === "advisor-001").slice(-5).reverse(),
    auditLogs: data.auditLogs.slice(-8).reverse(),
  };
}

export async function reviewDocument(documentId: string, status: "APPROVED" | "REJECTED", advisorNote?: string) {
  const data = await readLocalData();
  const document = data.documents.find((item) => item.id === documentId);
  if (!document) return null;
  document.status = status;
  if (advisorNote) document.advisorNote = advisorNote;
  data.notifications.push({ id: `notification-${Date.now()}`, userId: document.uploadedById ?? "student-001", title: "Document review updated", message: `${document.name} was ${status.toLowerCase()}.`, read: false });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: "advisor-001", action: `DOCUMENT_${status}`, entity: "Document", entityId: document.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return document;
}

export async function addDocument(document: LocalData["documents"][number]): Promise<void> {
  const data = await readLocalData();
  data.documents.push(document);
  data.notifications.push({ id: `notification-${Date.now()}`, userId: "advisor-001", title: "New document uploaded", message: `${document.name} is ready for review.`, read: false });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: document.uploadedById ?? "student-001", action: "DOCUMENT_UPLOADED", entity: "Document", entityId: document.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
}

export async function getStudentAppointments(studentId: string) {
  const data = await readLocalData();
  return data.appointments.filter((appointment) => appointment.studentId === studentId && appointment.status === "BOOKED");
}

export async function bookAppointment(input: { studentId: string; startsAt: string; endsAt: string }) {
  const data = await readLocalData();
  const application = data.applications.find((item) => item.studentId === input.studentId);
  if (!application) return { conflict: false as const, error: "Application not found" };
  const start = new Date(input.startsAt);
  const end = new Date(input.endsAt);
  const conflict = data.appointments.some((appointment) => appointment.status === "BOOKED" && new Date(appointment.startsAt) < end && new Date(appointment.endsAt) > start);
  if (conflict) return { conflict: true as const };
  const appointment = { id: `appointment-${Date.now()}`, applicationId: application.id, studentId: input.studentId, advisorId: application.advisorId, startsAt: input.startsAt, endsAt: input.endsAt, status: "BOOKED" as const };
  data.appointments.push(appointment);
  data.notifications.push({ id: `notification-${Date.now()}`, userId: "advisor-001", title: "Appointment booked", message: "A student booked a consulting call.", read: false });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: input.studentId, action: "APPOINTMENT_BOOKED", entity: "Appointment", entityId: appointment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { conflict: false as const, appointment };
}

export async function getStudentPayments(studentId: string) {
  const data = await readLocalData();
  const application = data.applications.find((item) => item.studentId === studentId);
  if (!application) return { payments: [], phases: [] };
  return { payments: data.payments.filter((payment) => payment.applicationId === application.id), phases: data.phases.filter((phase) => phase.applicationId === application.id) };
}

export async function createPhasePayment(studentId: string) {
  const data = await readLocalData();
  const application = data.applications.find((item) => item.studentId === studentId);
  const phase = data.phases.find((item) => item.applicationId === application?.id && item.status === "CURRENT");
  if (!application || !phase) return null;
  const existing = data.payments.find((payment) => payment.phaseId === phase.id && payment.status !== "FAILED" && payment.status !== "REFUNDED");
  if (existing) return existing;
  const payment = { id: `payment-${Date.now()}`, applicationId: application.id, phaseId: phase.id, amountCents: phase.priceCents, currency: "EUR", status: "PROCESSING" as const, createdAt: new Date().toISOString() };
  data.payments.push(payment);
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: studentId, action: "PAYMENT_STARTED", entity: "Payment", entityId: payment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return payment;
}

export async function completePhasePayment(paymentId: string, studentId?: string) {
  const data = await readLocalData();
  const payment = data.payments.find((item) => item.id === paymentId);
  if (!payment) return null;
  const application = data.applications.find((item) => item.id === payment.applicationId);
  if (studentId && application?.studentId !== studentId) return null;
  if (payment.status === "PAID") return payment;
  payment.status = "PAID";
  payment.paidAt = new Date().toISOString();
  const phase = data.phases.find((item) => item.id === payment.phaseId);
  if (phase) phase.status = "COMPLETED";
  const nextPhase = data.phases.find((item) => item.applicationId === payment.applicationId && item.order === (phase?.order ?? 0) + 1);
  if (nextPhase) nextPhase.status = "CURRENT";
  data.notifications.push({ id: `notification-${Date.now()}`, userId: application?.studentId ?? "", title: "Payment confirmed", message: "Your next application phase is now active.", read: false });
  data.notifications.push({ id: `notification-${Date.now() + 1}`, userId: "advisor-001", title: "Payment received", message: "A student payment activated a new phase.", read: false });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: application?.studentId ?? "", action: "PAYMENT_COMPLETED", entity: "Payment", entityId: payment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return payment;
}

export async function getUserNotifications(userId: string) {
  const data = await readLocalData();
  return data.notifications.filter((notification) => notification.userId === userId).sort((a, b) => b.id.localeCompare(a.id));
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const data = await readLocalData();
  const notification = data.notifications.find((item) => item.id === notificationId && item.userId === userId);
  if (!notification) return null;
  notification.read = true;
  await saveLocalData(data);
  return notification;
}
