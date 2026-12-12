import { archiveReasonFromMetadata } from "./archive-reasons";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { hashPassword, verifyPassword } from "./password";
import { prisma } from "./prisma";
import { getStandardApplicationPhaseName, STANDARD_APPLICATION_PHASES, type ApplicationPhaseStatus } from "./application-phases";
import { getPaymentMode } from "./payments";
import { isValidStudyDetails, STUDY_TYPES, type StudyType } from "./study-catalog";
import { announceBookedCall, removeMeetEvent } from "./appointment-meet";
import { planStudentPhases, type StudentPhaseEdit, type StudentPhaseEditError } from "./student-phases";

export type LocalRole = "student" | "advisor_admin" | "it_admin";
export type AdvisorPhaseTemplate = { id: string; advisorId: string; order: number; name: string; priceCents: number; isActive: boolean };

export type PortalUser = {
  id: string;
  name: string;
  email: string;
  role: LocalRole;
  dateOfBirth?: string;
  city?: string;
  phone?: string;
  avatarStorageKey?: string;
  avatarMimeType?: string;
  assignedAdvisorId?: string;
};

export type PortalMessage = {
  id: string;
  applicationId: string;
  senderId: string;
  senderName: string;
  senderRole: LocalRole;
  recipientId: string;
  body: string;
  read: boolean;
  createdAt: string;
};

export type LocalData = {
  users: Array<PortalUser & { passwordHash?: string; mustChangePassword?: boolean; locale?: string }>;
  applications: Array<{ id: string; studentId: string; advisorId: string; status: string; title?: string; destination: string; country?: string; university?: string; programme?: string; applicationDate?: string; studyType?: string; previousStudies?: string; languageCertifications?: string; progress: number; archivedAt?: string; archiveReason?: string; archiveNote?: string }>;
  documents: Array<{ id: string; applicationId: string; uploadedById?: string; name: string; storageKey?: string; mimeType?: string; sizeBytes?: number; status: string; advisorNote?: string }>;
  notifications: Array<{ id: string; userId: string; title: string; message: string; read: boolean; relatedType?: string; relatedId?: string }>;
  appointments: Array<{ id: string; applicationId: string; studentId: string; advisorId: string; startsAt: string; endsAt: string; status: "BOOKED" | "CANCELLED" | "COMPLETED"; meetingUrl?: string; googleEventId?: string }>;
  phases: Array<{ id: string; applicationId: string; name: string; order: number; status: ApplicationPhaseStatus; priceCents: number; priceSharedAt?: string }>;
  phasePrices?: Array<{ order: number; priceCents: number }>;
  standardPhases?: Array<{ order: number; name: string; priceCents: number }>;
  payments: Array<{ id: string; applicationId: string; phaseId: string; amountCents: number; currency: string; status: "REQUIRES_PAYMENT" | "PROCESSING" | "PAID" | "FAILED" | "REFUNDED"; providerRef?: string; advisorNote?: string; createdAt: string; paidAt?: string }>;
  messages: Array<{ id: string; applicationId: string; senderId: string; recipientId: string; body: string; read: boolean; createdAt: string }>;
  auditLogs: Array<{ id: string; actorId: string; action: string; entity: string; entityId: string; metadata?: string; createdAt: string }>;
  settings?: Record<string, string>;
  passwordResetTokens?: Array<{ id: string; userId: string; tokenHash: string; expiresAt: string; usedAt?: string; createdAt: string }>;
  googleConnections?: Array<{ userId: string; googleEmail: string; encryptedRefreshToken: string; needsReconnect: boolean; connectedAt: string }>;
  pushDevices?: Array<{ userId: string; token: string; platform: string; updatedAt: string }>;
  officialCallSources?: Array<{ id: string; url: string; status: string; error?: string; contentHash?: string; checkedAt?: string; changedAt?: string; data?: unknown }>;
};

const dataFile = path.join(process.cwd(), "data", "studio-italia.json");

function formatDateOfBirth(value: Date | string | null | undefined) {
  if (!value) return undefined;
  return typeof value === "string" ? value : value.toISOString().slice(0, 10);
}

function mapLocalUser(user: LocalData["users"][number]): PortalUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role, dateOfBirth: user.dateOfBirth, city: user.city, phone: user.phone, avatarStorageKey: user.avatarStorageKey, avatarMimeType: user.avatarMimeType };
}

function mapAssignedStudent(user: LocalData["users"][number]) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, avatarStorageKey: user.avatarStorageKey, phone: user.phone, city: user.city, dateOfBirth: user.dateOfBirth };
}

export type ApplicationStudyDetails = { country: string; university: string; programme?: string; applicationDate: string; studyType: StudyType };

export type PortalApplication = { id: string; studentId: string; advisorId: string; title: string; status: string; destination: string; country?: string; university?: string; programme?: string; applicationDate?: string; studyType?: string; previousStudies?: string; languageCertifications?: string; progress: number; currentPhase?: string; archivedAt?: string; archiveReason?: string; archiveNote?: string };

function getApplicationTitle(application: { title?: string; destination: string }) {
  return application.title?.trim() || `${application.destination} study application`;
}

function mapLocalApplication(application: LocalData["applications"][number], phases: LocalData["phases"]) : PortalApplication {
  const applicationPhases = phases.filter((phase) => phase.applicationId === application.id).sort((left, right) => left.order - right.order);
  return { ...application, title: getApplicationTitle(application), progress: applicationPhases.length ? Math.round(applicationPhases.filter((phase) => phase.status === "COMPLETED").length / applicationPhases.length * 100) : application.progress, currentPhase: applicationPhases.find((phase) => phase.status === "CURRENT")?.name };
}

function serializePayment(payment: { id: string; applicationId: string; phaseId: string; amountCents: number; currency: string; status: string; createdAt: Date; paidAt: Date | null }) {
  return { id: payment.id, applicationId: payment.applicationId, phaseId: payment.phaseId, amountCents: payment.amountCents, currency: payment.currency, status: payment.status, createdAt: payment.createdAt.toISOString(), paidAt: payment.paidAt?.toISOString() };
}

function serializeLocalPayment(payment: LocalData["payments"][number]) {
  return { id: payment.id, applicationId: payment.applicationId, phaseId: payment.phaseId, amountCents: payment.amountCents, currency: payment.currency, status: payment.status, createdAt: payment.createdAt, paidAt: payment.paidAt };
}

function serializePhase(phase: { id: string; applicationId: string; name: string; order: number; status: ApplicationPhaseStatus; priceCents: number; priceSharedAt?: Date | string | null }) {
  return { id: phase.id, applicationId: phase.applicationId, name: phase.name, order: phase.order, status: phase.status, priceCents: phase.priceCents, priceSharedAt: toIso(phase.priceSharedAt) };
}

function toIso(value: Date | string | null | undefined) {
  return value ? (typeof value === "string" ? value : value.toISOString()) : undefined;
}

// Phase prices are hidden from students until the advisor presses "Share price".
// A phase that already has a live payment record (requested, processing or paid) counts as shared,
// so older applications and their payment history keep working.
const SHARING_PAYMENT_STATUSES = ["REQUIRES_PAYMENT", "PROCESSING", "PAID"];
type SharingPayment = { phaseId?: string | null; status: string };

export function isPhasePriceShared(phase: { id: string; priceSharedAt?: Date | string | null }, payments: SharingPayment[]) {
  return Boolean(phase.priceSharedAt) || payments.some((payment) => payment.phaseId === phase.id && SHARING_PAYMENT_STATUSES.includes(payment.status));
}

/** A phase as a student may see it: the price is 0 until it is shared, so it never reaches the page, the app or the API. */
function toStudentPhase(phase: { id: string; applicationId: string; name: string; order: number; status: ApplicationPhaseStatus; priceCents: number; priceSharedAt?: Date | string | null }, payments: SharingPayment[]) {
  const priceShared = isPhasePriceShared(phase, payments);
  return { id: phase.id, applicationId: phase.applicationId, name: phase.name, order: phase.order, status: phase.status, priceCents: priceShared ? phase.priceCents : 0, priceShared };
}

function normalizeLocalPhaseState(data: LocalData) {
  data.standardPhases = STANDARD_APPLICATION_PHASES.map((standard) => ({
    order: standard.order,
    name: standard.name,
    priceCents: data.standardPhases?.find((item) => item.order === standard.order)?.priceCents ?? 0,
  }));
  const applicationIds = new Set(data.applications.map((application) => application.id));
  for (const applicationId of applicationIds) {
    // Each application keeps its own phases (names, number and prices), so only the statuses are tidied here.
    const phases = data.phases.filter((phase) => phase.applicationId === applicationId).sort((left, right) => left.order - right.order);
    const current = phases.filter((phase) => phase.status === "CURRENT").sort((left, right) => right.order - left.order)[0];
    const assigned = current ?? phases.find((phase) => phase.status !== "COMPLETED");
    if (!assigned) continue;
    phases.forEach((phase) => {
      phase.status = phase.id === assigned.id ? "CURRENT" : phase.order < assigned.order ? "COMPLETED" : "LOCKED";
    });
  }
}

// Remembers which notifications existed when a copy of the local data was read,
// so saveLocalData can email only the notifications that copy added.
const loadedNotificationIds = new WeakMap<LocalData, Set<string>>();

export async function readLocalData(): Promise<LocalData> {
  const contents = await readFile(dataFile, "utf8");
  const data = JSON.parse(contents) as LocalData;
  normalizeLocalPhaseState(data);
  loadedNotificationIds.set(data, new Set(data.notifications.map((notification) => notification.id)));
  return data;
}

export async function saveLocalData(data: LocalData): Promise<void> {
  await writeFile(dataFile, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  const known = loadedNotificationIds.get(data);
  if (!known) return;
  const added = data.notifications.filter((notification) => !known.has(notification.id));
  added.forEach((notification) => known.add(notification.id));
  if (added.length) {
    const { scheduleNotificationEmails } = await import("./notification-email");
    scheduleNotificationEmails(added.map(({ userId, title, message, relatedType, relatedId }) => ({ userId, title, message, relatedType, relatedId })));
  }
}

export async function getStudentOverview(studentId: string, requestedApplicationId?: string) {
  if (process.env.NODE_ENV === "production") {
    const applications = await prisma.application.findMany({ where: { studentId }, include: { student: true, advisor: true, documents: true, phases: true, payments: { select: { phaseId: true, status: true } } }, orderBy: { updatedAt: "desc" } });
    const application = (requestedApplicationId ? applications.find((item) => item.id === requestedApplicationId) : undefined) ?? applications.find((item) => !item.archivedAt) ?? applications[0];
    if (!application) return null;
    const toSummary = (item: typeof applications[number]): PortalApplication => ({ archivedAt: item.archivedAt?.toISOString(), archiveReason: item.archiveReason ?? undefined, archiveNote: item.archiveNote ?? undefined, id: item.id, studentId: item.studentId, advisorId: item.advisorId ?? "", title: item.title, status: item.status, destination: item.destination, country: item.country ?? undefined, university: item.university ?? undefined, programme: item.programme ?? undefined, applicationDate: formatDateOfBirth(item.applicationDate), studyType: item.studyType ?? undefined, previousStudies: item.previousStudies ?? undefined, languageCertifications: item.languageCertifications ?? undefined, progress: item.phases.length ? Math.round(item.phases.filter((phase) => phase.status === "COMPLETED").length / item.phases.length * 100) : 0, currentPhase: item.phases.find((phase) => phase.status === "CURRENT")?.name });
    return { student: { id: application.student.id, name: application.student.name, email: application.student.email, role: application.student.role === "STUDENT" ? "student" as const : "advisor_admin" as const, dateOfBirth: formatDateOfBirth(application.student.dateOfBirth), city: application.student.city ?? undefined, phone: application.student.phone ?? undefined, avatarStorageKey: application.student.avatarStorageKey ?? undefined, avatarMimeType: application.student.avatarMimeType ?? undefined }, advisor: application.advisor ? { id: application.advisor.id, name: application.advisor.name, email: application.advisor.email, avatarStorageKey: application.advisor.avatarStorageKey ?? undefined } : null, application: toSummary(application), applications: applications.map(toSummary), phases: application.phases.slice().sort((left, right) => left.order - right.order).map((phase) => toStudentPhase(phase, application.payments)), documents: application.documents.map((document) => ({ id: document.id, applicationId: document.applicationId, uploadedById: document.uploadedById, name: document.name, storageKey: document.storageKey, mimeType: document.mimeType, sizeBytes: document.sizeBytes, status: document.status, advisorNote: document.advisorNote })), notifications: await getUserNotifications(studentId) };
  }
  const data = await readLocalData();
  const applications = data.applications.filter((item) => item.studentId === studentId);
  const application = (requestedApplicationId ? applications.find((item) => item.id === requestedApplicationId) : undefined) ?? applications.filter((item) => !item.archivedAt).at(-1) ?? applications[applications.length - 1];
  if (!application) return null;
  const advisor = data.users.find((user) => user.id === application.advisorId);
  const mappedApplication = mapLocalApplication(application, data.phases);
  return {
    student: data.users.find((user) => user.id === studentId) ? mapLocalUser(data.users.find((user) => user.id === studentId)!) : null,
    advisor: advisor ? mapLocalUser(advisor) : null,
    application: mappedApplication,
    applications: applications.slice().reverse().map((item) => mapLocalApplication(item, data.phases)),
    documents: data.documents.filter((document) => document.applicationId === application.id),
    phases: data.phases.filter((phase) => phase.applicationId === application.id).sort((left, right) => left.order - right.order).map((phase) => toStudentPhase(phase, data.payments)),
    notifications: data.notifications.filter((notification) => notification.userId === studentId),
  };
}

export async function getStudentApplication(studentId: string, requestedApplicationId?: string) {
  if (process.env.NODE_ENV === "production") return prisma.application.findFirst({ where: { studentId, ...(requestedApplicationId ? { id: requestedApplicationId } : {}) }, orderBy: { updatedAt: "desc" } });
  const data = await readLocalData();
  const applications = data.applications.filter((item) => item.studentId === studentId);
  return (requestedApplicationId ? applications.find((item) => item.id === requestedApplicationId) : undefined) ?? applications[applications.length - 1] ?? null;
}

export type StudentApplicationInput = { country: string; university: string; applicationDate: string; studyType: StudyType };
export type StudentIntakeInput = { previousStudies: string; languageCertifications: string };

export async function getStandardPhaseCatalog() {
  if (process.env.NODE_ENV === "production") {
    const stored = await prisma.standardPhase.findMany({ orderBy: { order: "asc" } });
    return STANDARD_APPLICATION_PHASES.map((phase) => ({ order: phase.order, name: phase.name, priceCents: stored.find((item) => item.order === phase.order)?.priceCents ?? 0 }));
  }
  const data = await readLocalData();
  return data.standardPhases ?? [];
}

export async function updateStandardPhasePrice(order: number, priceCents: number, advisorId: string) {
  if (!getStandardApplicationPhaseName(order) || !Number.isInteger(priceCents) || priceCents < 0 || priceCents > 10_000_000) return { error: "INVALID_PRICE" as const };
  if (process.env.NODE_ENV === "production") {
    try {
      return await prisma.$transaction(async (tx) => {
        const advisor = await tx.user.findUnique({ where: { id: advisorId }, select: { role: true } });
        if (advisor?.role !== "ADVISOR_ADMIN") return { error: "NOT_FOUND" as const };
        const previous = await tx.standardPhase.findUnique({ where: { order } });
        if (!previous) return { error: "NOT_FOUND" as const };
        if (previous.priceCents === priceCents) return { phase: { order, name: getStandardApplicationPhaseName(order)!, priceCents }, affectedApplications: 0 };
        // The catalog is only the starting point for new applications: each student keeps their own phase prices.
        await tx.standardPhase.update({ where: { order }, data: { priceCents } });
        await tx.auditLog.create({ data: { actorId: advisorId, action: "STANDARD_PHASE_PRICE_UPDATED", entity: "StandardPhase", entityId: String(order), metadata: JSON.stringify({ previousPriceCents: previous.priceCents, priceCents, affectedApplications: 0 }) } });
        return { phase: { order, name: getStandardApplicationPhaseName(order)!, priceCents }, affectedApplications: 0 };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "CONFLICT" as const };
      throw error;
    }
  }
  const data = await readLocalData();
  const advisor = data.users.find((user) => user.id === advisorId && user.role === "advisor_admin");
  const standard = data.standardPhases?.find((phase) => phase.order === order);
  if (!advisor || !standard) return { error: "NOT_FOUND" as const };
  if (standard.priceCents === priceCents) return { phase: { ...standard }, affectedApplications: 0 };
  const previousPriceCents = standard.priceCents;
  standard.priceCents = priceCents;
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: advisorId, action: "STANDARD_PHASE_PRICE_UPDATED", entity: "StandardPhase", entityId: String(order), createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { phase: { ...standard }, affectedApplications: 0, previousPriceCents };
}

export async function submitStudentApplication(studentId: string, details: StudentApplicationInput) {
  if (!isValidStudyDetails(details)) return { error: "INVALID_DETAILS" as const };
  const studyLabel = STUDY_TYPES.find((type) => type.value === details.studyType)!.label;
  const title = `${studyLabel} at ${details.university}`;
  if (process.env.NODE_ENV === "production") {
    return prisma.$transaction(async (tx) => {
      const student = await tx.user.findUnique({ where: { id: studentId }, select: { role: true } });
      if (student?.role !== "STUDENT") return { error: "STUDENT_NOT_FOUND" as const };
      const previous = await tx.application.findFirst({ where: { studentId, advisorId: { not: null } }, orderBy: { updatedAt: "desc" }, select: { advisorId: true } });
      const assigned = previous?.advisorId ? await tx.user.findFirst({ where: { id: previous.advisorId, role: "ADVISOR_ADMIN" }, select: { id: true } }) : null;
      const advisors = assigned ? [] : await tx.user.findMany({ where: { role: "ADVISOR_ADMIN" }, select: { id: true, _count: { select: { advisedApps: true } } }, orderBy: { createdAt: "asc" } });
      const advisorId = assigned?.id ?? advisors.sort((left, right) => left._count.advisedApps - right._count.advisedApps)[0]?.id;
      if (!advisorId) return { error: "ADVISOR_UNAVAILABLE" as const };
      const template = await tx.advisorPhase.findMany({ where: { advisorId, isActive: true }, orderBy: { order: "asc" } });
      const phases = template.length ? template : (await tx.standardPhase.findMany({ orderBy: { order: "asc" } })).map((phase) => ({ order: phase.order, name: phase.name, priceCents: phase.priceCents }));
      const application = await tx.application.create({
        data: {
          studentId, advisorId, title, status: "IN_PROGRESS", destination: details.country, country: details.country, university: details.university,
          applicationDate: new Date(`${details.applicationDate}T00:00:00.000Z`), studyType: details.studyType,
          phases: { create: phases.map((phase) => ({ order: phase.order, name: phase.name, status: phase.order === 1 ? "CURRENT" as const : "LOCKED" as const, priceCents: phase.priceCents })) },
        }, select: { id: true, title: true },
      });
      await tx.notification.createMany({ data: [
        { userId: advisorId, title: "New application submitted", message: `${title} is ready for your review.`, relatedType: "Application", relatedId: application.id },
        { userId: studentId, title: "Application submitted", message: "Your study application has been submitted to your advisor.", relatedType: "Application", relatedId: application.id },
      ] });
      await tx.auditLog.create({ data: { actorId: studentId, action: "APPLICATION_SUBMITTED", entity: "Application", entityId: application.id } });
      return { application };
    });
  }
  const data = await readLocalData();
  const student = data.users.find((user) => user.id === studentId && user.role === "student");
  if (!student) return { error: "STUDENT_NOT_FOUND" as const };
  const previous = data.applications.filter((application) => application.studentId === studentId).slice().reverse().find((application) => data.users.some((user) => user.id === application.advisorId && user.role === "advisor_admin"));
  const advisors = data.users.filter((user) => user.role === "advisor_admin");
  const advisorId = previous?.advisorId ?? advisors.sort((left, right) => data.applications.filter((item) => item.advisorId === left.id).length - data.applications.filter((item) => item.advisorId === right.id).length)[0]?.id;
  if (!advisorId) return { error: "ADVISOR_UNAVAILABLE" as const };
  const applicationId = `application-${randomUUID()}`;
  data.applications.push({ id: applicationId, studentId, advisorId, title, status: "IN_PROGRESS", destination: details.country, country: details.country, university: details.university, applicationDate: details.applicationDate, studyType: details.studyType, progress: 0 });
  const template = (data as LocalData & { advisorPhases?: AdvisorPhaseTemplate[] }).advisorPhases?.filter((phase) => phase.advisorId === advisorId && phase.isActive).sort((a, b) => a.order - b.order);
  const phases = template?.length ? template : STANDARD_APPLICATION_PHASES.map((phase) => ({ order: phase.order, name: phase.name, priceCents: data.standardPhases?.find((item) => item.order === phase.order)?.priceCents ?? 0 }));
  phases.forEach((phase) => data.phases.push({ id: `phase-${randomUUID()}`, applicationId, order: phase.order, name: phase.name, status: phase.order === 1 ? "CURRENT" : "LOCKED", priceCents: phase.priceCents }));
  data.notifications.push({ id: `notification-${randomUUID()}`, userId: advisorId, title: "New application submitted", message: `${title} is ready for your review.`, read: false, relatedType: "Application", relatedId: applicationId });
  data.notifications.push({ id: `notification-${randomUUID()}`, userId: studentId, title: "Application submitted", message: "Your study application has been submitted to your advisor.", read: false, relatedType: "Application", relatedId: applicationId });
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: studentId, action: "APPLICATION_SUBMITTED", entity: "Application", entityId: applicationId, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { application: { id: applicationId, title } };
}

export async function getLocalUser(userId: string) {
  if (process.env.NODE_ENV === "production") return prisma.user.findUnique({ where: { id: userId } }).then((user) => user ? { id: user.id, name: user.name, email: user.email, role: user.role === "STUDENT" ? "student" as const : "advisor_admin" as const, dateOfBirth: formatDateOfBirth(user.dateOfBirth), city: user.city ?? undefined, phone: user.phone ?? undefined, avatarStorageKey: user.avatarStorageKey ?? undefined, avatarMimeType: user.avatarMimeType ?? undefined } : null);
  const data = await readLocalData();
  const user = data.users.find((item) => item.id === userId);
  return user ? mapLocalUser(user) : null;
}

export type ProfileUpdateInput = {
  name: string;
  dateOfBirth: string | null;
  city: string | null;
  phone: string | null;
  currentPassword?: string;
  newPassword?: string;
};

export async function updateUserProfile(userId: string, input: ProfileUpdateInput) {
  if (process.env.NODE_ENV === "production") {
    const existing = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    if (!existing) return { error: "NOT_FOUND" as const };
    if (input.newPassword && (!input.currentPassword || !verifyPassword(input.currentPassword, existing.passwordHash))) return { error: "INVALID_CURRENT_PASSWORD" as const };
    const data: Prisma.UserUpdateInput = { name: input.name, dateOfBirth: input.dateOfBirth ? new Date(`${input.dateOfBirth}T00:00:00.000Z`) : null, city: input.city, phone: input.phone };
    if (input.newPassword) data.passwordHash = hashPassword(input.newPassword);
    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { id: userId }, data, select: { id: true, name: true, email: true, role: true, dateOfBirth: true, city: true, phone: true, avatarStorageKey: true, avatarMimeType: true } });
      await tx.auditLog.create({ data: { actorId: userId, action: input.newPassword ? "PROFILE_UPDATED_PASSWORD_CHANGED" : "PROFILE_UPDATED", entity: "User", entityId: userId } });
      return user;
    });
    return { user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role === "STUDENT" ? "student" as const : "advisor_admin" as const, dateOfBirth: formatDateOfBirth(updated.dateOfBirth), city: updated.city ?? undefined, phone: updated.phone ?? undefined, avatarStorageKey: updated.avatarStorageKey ?? undefined, avatarMimeType: updated.avatarMimeType ?? undefined } };
  }

  const data = await readLocalData();
  const user = data.users.find((item) => item.id === userId);
  if (!user) return { error: "NOT_FOUND" as const };
  if (input.newPassword && (!input.currentPassword || !user.passwordHash || !verifyPassword(input.currentPassword, user.passwordHash))) return { error: "INVALID_CURRENT_PASSWORD" as const };
  user.name = input.name;
  if (input.dateOfBirth) user.dateOfBirth = input.dateOfBirth; else delete user.dateOfBirth;
  if (input.city) user.city = input.city; else delete user.city;
  if (input.phone) user.phone = input.phone; else delete user.phone;
  if (input.newPassword) user.passwordHash = hashPassword(input.newPassword);
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: userId, action: input.newPassword ? "PROFILE_UPDATED_PASSWORD_CHANGED" : "PROFILE_UPDATED", entity: "User", entityId: userId, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { user: mapLocalUser(user) };
}

export async function getUserAvatar(userId: string) {
  if (process.env.NODE_ENV === "production") return prisma.user.findUnique({ where: { id: userId }, select: { avatarStorageKey: true, avatarMimeType: true } }).then((user) => user?.avatarStorageKey ? { storageKey: user.avatarStorageKey, mimeType: user.avatarMimeType ?? "application/octet-stream" } : null);
  const data = await readLocalData();
  const user = data.users.find((item) => item.id === userId);
  return user?.avatarStorageKey ? { storageKey: user.avatarStorageKey, mimeType: user.avatarMimeType ?? "application/octet-stream" } : null;
}

export async function canViewUserAvatar(viewerId: string, viewerRole: LocalRole, ownerId: string) {
  if (viewerId === ownerId) return true;
  if (viewerRole === "it_admin") {
    if (process.env.NODE_ENV === "production") return Boolean(await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true } }));
    const data = await readLocalData(); return data.users.some((user) => user.id === ownerId);
  }
  if (process.env.NODE_ENV === "production") {
    const application = await prisma.application.findFirst({
      where: viewerRole === "student" ? { studentId: viewerId, advisorId: ownerId } : { advisorId: viewerId, studentId: ownerId },
      select: { id: true },
    });
    return Boolean(application);
  }
  const data = await readLocalData();
  return data.applications.some((application) => viewerRole === "student"
    ? application.studentId === viewerId && application.advisorId === ownerId
    : application.advisorId === viewerId && application.studentId === ownerId);
}

export async function updateUserAvatar(userId: string, storageKey: string, mimeType: string) {
  if (process.env.NODE_ENV === "production") {
    const user = await prisma.user.update({ where: { id: userId }, data: { avatarStorageKey: storageKey, avatarMimeType: mimeType }, select: { avatarStorageKey: true, avatarMimeType: true } });
    await prisma.auditLog.create({ data: { actorId: userId, action: "PROFILE_PHOTO_UPDATED", entity: "User", entityId: userId } });
    return { storageKey: user.avatarStorageKey as string, mimeType: user.avatarMimeType as string };
  }
  const data = await readLocalData();
  const user = data.users.find((item) => item.id === userId);
  if (!user) return null;
  user.avatarStorageKey = storageKey;
  user.avatarMimeType = mimeType;
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: userId, action: "PROFILE_PHOTO_UPDATED", entity: "User", entityId: userId, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { storageKey, mimeType };
}

export async function getDocumentAccess(documentId: string, userId: string, role: LocalRole) {
  if (process.env.NODE_ENV === "production") {
    const document = await prisma.document.findUnique({ where: { id: documentId }, include: { application: true } });
    if (!document || (role === "advisor_admin" ? document.application.advisorId !== userId : document.application.studentId !== userId)) return null;
    return { id: document.id, applicationId: document.applicationId, uploadedById: document.uploadedById, name: document.name, storageKey: document.storageKey, mimeType: document.mimeType, sizeBytes: document.sizeBytes, status: document.status, advisorNote: document.advisorNote };
  }
  const data = await readLocalData();
  const document = data.documents.find((item) => item.id === documentId);
  if (!document) return null;
  const application = data.applications.find((item) => item.id === document.applicationId);
  if (!application) return null;
  return role === "advisor_admin" ? application.advisorId === userId ? document : null : application.studentId === userId ? document : null;
}

export async function deleteStudentDocument(documentId: string, studentId: string): Promise<{ storageKey: string } | { error: "NOT_FOUND" | "APPROVED" | "NOT_UPLOADED" | "CONFLICT" }> {
  if (process.env.NODE_ENV === "production") {
    const document = await prisma.document.findUnique({ where: { id: documentId }, include: { application: true } });
    if (!document || document.application.studentId !== studentId || document.uploadedById !== studentId) return { error: "NOT_FOUND" };
    if (document.status === "APPROVED") return { error: "APPROVED" };
    if (document.status === "REQUIRED") return { error: "NOT_UPLOADED" };
    return prisma.$transaction(async (tx) => {
      const removed = await tx.document.deleteMany({ where: { id: documentId, uploadedById: studentId, application: { studentId }, status: { in: ["PENDING_REVIEW", "REJECTED"] } } });
      if (!removed.count) return { error: "CONFLICT" as const };
      await tx.auditLog.create({ data: { actorId: studentId, action: "DOCUMENT_DELETED", entity: "Document", entityId: documentId, metadata: JSON.stringify({ applicationId: document.applicationId, name: document.name }) } });
      if (document.application.advisorId) await tx.notification.create({ data: { userId: document.application.advisorId, title: "Document deleted", message: `${document.name} was removed by the student.` } });
      return { storageKey: document.storageKey };
    });
  }
  const data = await readLocalData();
  const document = data.documents.find((item) => item.id === documentId);
  const application = data.applications.find((item) => item.id === document?.applicationId && item.studentId === studentId);
  if (!document || !application || document.uploadedById !== studentId) return { error: "NOT_FOUND" };
  if (document.status === "APPROVED") return { error: "APPROVED" };
  if (document.status === "REQUIRED") return { error: "NOT_UPLOADED" };
  data.documents = data.documents.filter((item) => item.id !== documentId);
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: studentId, action: "DOCUMENT_DELETED", entity: "Document", entityId: documentId, createdAt: new Date().toISOString() });
  if (application.advisorId) data.notifications.push({ id: `notification-${randomUUID()}`, userId: application.advisorId, title: "Document deleted", message: `${document.name} was removed by the student.`, read: false });
  await saveLocalData(data);
  return { storageKey: document.storageKey ?? "" };
}

export async function getAdvisorStudents(advisorId = "advisor-001") {
  return (await getAdvisorWorkspace(advisorId)).students;
}

async function findAdvisorForNewApplication(studentId: string) {
  if (process.env.NODE_ENV === "production") {
    const previous = await prisma.application.findFirst({ where: { studentId, advisorId: { not: null } }, orderBy: { createdAt: "desc" }, select: { advisorId: true } });
    if (previous?.advisorId) return previous.advisorId;
    const student = await prisma.user.findUnique({ where: { id: studentId }, select: { assignedAdvisorId: true } });
    if (student?.assignedAdvisorId) return student.assignedAdvisorId;
    const advisor = await prisma.user.findFirst({ where: { role: "ADVISOR_ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true } });
    return advisor?.id ?? null;
  }
  const data = await readLocalData();
  const previous = [...data.applications].reverse().find((application) => application.studentId === studentId && application.advisorId);
  const assignedAdvisorId = data.users.find((user) => user.id === studentId)?.assignedAdvisorId;
  return previous?.advisorId ?? assignedAdvisorId ?? data.users.find((user) => user.role === "advisor_admin")?.id ?? null;
}

export type NewStudentAccount = { name: string; email: string; password: string; assignedAdvisorId?: string };

export async function createStudentAccount(input: NewStudentAccount) {
  const email = input.email.trim().toLowerCase();
  const passwordHash = hashPassword(input.password);
  const actorLabel = input.assignedAdvisorId ? "STUDENT_ACCOUNT_CREATED" : "STUDENT_REGISTERED";
  if (process.env.NODE_ENV === "production") {
    try {
      const user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({ data: { name: input.name, email, passwordHash, role: "STUDENT", assignedAdvisorId: input.assignedAdvisorId ?? null, mustChangePassword: Boolean(input.assignedAdvisorId) }, select: { id: true, name: true, email: true } });
        await tx.notification.create({ data: { userId: created.id, title: "Welcome to Madavia", message: "Start your first study application from your dashboard." } });
        await tx.auditLog.create({ data: { actorId: input.assignedAdvisorId ?? created.id, action: actorLabel, entity: "User", entityId: created.id } });
        return created;
      });
      return { user };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: "EMAIL_TAKEN" as const };
      throw error;
    }
  }
  const data = await readLocalData();
  if (data.users.some((user) => user.email.toLowerCase() === email)) return { error: "EMAIL_TAKEN" as const };
  const id = `student-${randomUUID()}`;
  data.users.push({ id, name: input.name, email, role: "student", passwordHash, ...(input.assignedAdvisorId ? { assignedAdvisorId: input.assignedAdvisorId, mustChangePassword: true } : {}) });
  data.notifications.push({ id: `notification-${randomUUID()}`, userId: id, title: "Welcome to Madavia", message: "Start your first study application from your dashboard.", read: false });
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: input.assignedAdvisorId ?? id, action: actorLabel, entity: "User", entityId: id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { user: { id, name: input.name, email } };
}

export async function getAdvisorStudentsWithoutApplication(advisorId: string) {
  if (process.env.NODE_ENV === "production") {
    return prisma.user.findMany({ where: { role: "STUDENT", assignedAdvisorId: advisorId, applications: { none: {} } }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, email: true, avatarStorageKey: true } });
  }
  const data = await readLocalData();
  return data.users.filter((user) => user.role === "student" && user.assignedAdvisorId === advisorId && !data.applications.some((application) => application.studentId === user.id)).reverse().map((user) => ({ id: user.id, name: user.name, email: user.email, avatarStorageKey: user.avatarStorageKey }));
}

export async function getItAdminAdvisors() {
  if (process.env.NODE_ENV === "production") {
    const advisors = await prisma.user.findMany({ where: { role: "ADVISOR_ADMIN" }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, email: true, city: true, phone: true, avatarStorageKey: true, createdAt: true, advisedApps: { select: { studentId: true, status: true } } } });
    return advisors.map(({ advisedApps, createdAt, ...advisor }) => ({ ...advisor, createdAt: createdAt.toISOString(), studentCount: new Set(advisedApps.map((application) => application.studentId)).size, activeApplicationCount: advisedApps.filter((application) => application.status === "IN_PROGRESS").length }));
  }
  const data = await readLocalData();
  return data.users.filter((user) => user.role === "advisor_admin").map((user) => {
    const applications = data.applications.filter((application) => application.advisorId === user.id);
    return { id: user.id, name: user.name, email: user.email, city: user.city ?? null, phone: user.phone ?? null, avatarStorageKey: user.avatarStorageKey, createdAt: (user as { createdAt?: string }).createdAt ?? "", studentCount: new Set(applications.map((application) => application.studentId)).size, activeApplicationCount: applications.filter((application) => application.status === "IN_PROGRESS").length };
  });
}

export async function getItAdminStats() {
  if (process.env.NODE_ENV === "production") { const [students, advisors, activeApplications, pendingDocuments] = await Promise.all([prisma.user.count({ where: { role: "STUDENT" } }), prisma.user.count({ where: { role: "ADVISOR_ADMIN" } }), prisma.application.count({ where: { status: "IN_PROGRESS" } }), prisma.document.count({ where: { status: { in: ["PENDING_REVIEW", "REQUIRED"] } } })]); return { students, advisors, activeApplications, pendingDocuments }; }
  const data = await readLocalData(); return { students: data.users.filter((user) => user.role === "student").length, advisors: data.users.filter((user) => user.role === "advisor_admin").length, activeApplications: data.applications.filter((item) => item.status === "IN_PROGRESS").length, pendingDocuments: data.documents.filter((item) => item.status === "PENDING_REVIEW" || item.status === "REQUIRED").length };
}

type PhaseState = { order: number; status: string };

export function deriveApplicationStatus(currentStatus: string, phases: PhaseState[]) {
  if (currentStatus === "PAUSED" || !phases.length) return currentStatus;
  if (phases.every((phase) => phase.status === "COMPLETED")) return "COMPLETED";
  if (phases.some((phase) => phase.status === "COMPLETED")) return "IN_PROGRESS";
  return "DRAFT";
}

async function syncApplicationStatus(applicationId: string) {
  const application = await prisma.application.findUnique({ where: { id: applicationId }, select: { status: true, studentId: true, title: true, phases: { select: { order: true, status: true } } } });
  if (!application) return;
  const status = deriveApplicationStatus(application.status, application.phases) as "DRAFT" | "IN_PROGRESS" | "COMPLETED" | "PAUSED";
  if (status === application.status) return;
  await prisma.application.update({ where: { id: applicationId }, data: { status } });
  if (status === "COMPLETED") await prisma.notification.create({ data: { userId: application.studentId, title: "Application completed", message: `Every phase of ${application.title} is complete. Congratulations!` } });
}

function syncLocalApplicationStatus(data: LocalData, applicationId: string) {
  const application = data.applications.find((item) => item.id === applicationId);
  if (!application) return;
  const status = deriveApplicationStatus(application.status, data.phases.filter((phase) => phase.applicationId === applicationId));
  if (status === application.status) return;
  application.status = status;
  if (status === "COMPLETED") data.notifications.push({ id: `notification-${randomUUID()}`, userId: application.studentId, title: "Application completed", message: `Every phase of ${getApplicationTitle(application)} is complete. Congratulations!`, read: false });
}

export type StandardPhasePrice = { order: number; name: string; priceCents: number };

export async function getStandardPhasePrices(): Promise<StandardPhasePrice[]> {
  const stored = process.env.NODE_ENV === "production" ? await prisma.standardPhasePrice.findMany() : (await readLocalData()).phasePrices ?? [];
  return STANDARD_APPLICATION_PHASES.map((phase) => ({ order: phase.order, name: phase.name, priceCents: stored.find((item) => item.order === phase.order)?.priceCents ?? 0 }));
}

/**
 * The four standard phases with their default prices. Until an advisor saves their own template,
 * new applications start from these. The price list (StandardPhasePrice) wins over the older catalog.
 */
async function getDefaultStartingPhases() {
  const [catalog, prices] = await Promise.all([getStandardPhaseCatalog(), process.env.NODE_ENV === "production" ? prisma.standardPhasePrice.findMany() : readLocalData().then((data) => data.phasePrices ?? [])]);
  return STANDARD_APPLICATION_PHASES.map((phase) => ({ order: phase.order, name: phase.name as string, priceCents: prices.find((item) => item.order === phase.order)?.priceCents ?? catalog.find((item) => item.order === phase.order)?.priceCents ?? 0 }));
}

export async function getAdvisorPhaseTemplates(advisorId: string): Promise<AdvisorPhaseTemplate[]> {
  if (process.env.NODE_ENV === "production") {
    const saved = await prisma.advisorPhase.findMany({ where: { advisorId }, orderBy: { order: "asc" } });
    if (saved.length) return saved;
  } else {
    const data = await readLocalData();
    const existing = (data as LocalData & { advisorPhases?: AdvisorPhaseTemplate[] }).advisorPhases?.filter((phase) => phase.advisorId === advisorId) ?? [];
    if (existing.length) return existing.sort((a, b) => a.order - b.order);
  }
  // An advisor who never saved a template uses the standard phases, so show those to edit.
  return (await getDefaultStartingPhases()).map((phase) => ({ id: `template-${advisorId}-${phase.order}`, advisorId, order: phase.order, name: phase.name, priceCents: phase.priceCents, isActive: true }));
}

/**
 * The phases a new application starts with: a copy of the advisor's template (Phases and pricing).
 * After that the copy belongs to the student: the advisor edits it on the student's page and
 * later template changes never touch it.
 */
export async function getStartingPhases(advisorId: string | null | undefined) {
  const template = advisorId ? (await getAdvisorPhaseTemplates(advisorId)).filter((phase) => phase.isActive) : [];
  const source = template.length ? template : await getDefaultStartingPhases();
  return source.slice().sort((a, b) => a.order - b.order).map((phase, index) => ({ order: index + 1, name: phase.name, priceCents: phase.priceCents }));
}

export async function updateAdvisorPhaseTemplates(advisorId: string, phases: Array<{ id?: string; order: number; name: string; priceCents: number; isActive: boolean }>) {
  const clean = phases.filter((phase) => phase.name.trim()).sort((a, b) => a.order - b.order).map((phase, index) => ({ ...phase, order: index + 1, name: phase.name.trim(), priceCents: Math.max(0, Math.round(phase.priceCents)), isActive: phase.isActive }));
  if (!clean.length || clean.length > 20) return { error: "INVALID_PHASES" as const };
  if (process.env.NODE_ENV === "production") {
    const advisor = await prisma.user.findFirst({ where: { id: advisorId, role: "ADVISOR_ADMIN" }, select: { id: true } });
    if (!advisor) return { error: "NOT_FOUND" as const };
    await prisma.$transaction(async (tx) => { await tx.advisorPhase.deleteMany({ where: { advisorId } }); await tx.advisorPhase.createMany({ data: clean.map((phase) => ({ advisorId, order: phase.order, name: phase.name, priceCents: phase.priceCents, isActive: phase.isActive })) }); });
    return { phases: await getAdvisorPhaseTemplates(advisorId) };
  }
  const data = await readLocalData() as LocalData & { advisorPhases?: AdvisorPhaseTemplate[] };
  data.advisorPhases = [...(data.advisorPhases ?? []).filter((phase) => phase.advisorId !== advisorId), ...clean.map((phase, index) => ({ id: phase.id ?? `template-${randomUUID()}`, advisorId, order: index + 1, name: phase.name, priceCents: phase.priceCents, isActive: phase.isActive }))];
  await saveLocalData(data);
  return { phases: await getAdvisorPhaseTemplates(advisorId) };
}

export async function updateStandardPhasePrices(advisorId: string, prices: Array<{ order: number; priceCents: number }>) {
  const byOrder = new Map(prices.map((price) => [price.order, price.priceCents]));
  if (process.env.NODE_ENV === "production") {
    const updatedPhases = await prisma.$transaction(async (tx) => {
      for (const phase of STANDARD_APPLICATION_PHASES) {
        const priceCents = byOrder.get(phase.order);
        if (priceCents === undefined) continue;
        await tx.standardPhasePrice.upsert({ where: { order: phase.order }, create: { order: phase.order, priceCents }, update: { priceCents } });
      }
      await tx.auditLog.create({ data: { actorId: advisorId, action: "PHASE_PRICES_UPDATED", entity: "StandardPhasePrice", entityId: "standard", metadata: JSON.stringify(prices) } });
      return 0;
    });
    return { prices: await getStandardPhasePrices(), updatedPhases };
  }
  const data = await readLocalData();
  data.phasePrices = STANDARD_APPLICATION_PHASES.map((phase) => ({ order: phase.order, priceCents: byOrder.get(phase.order) ?? data.phasePrices?.find((item) => item.order === phase.order)?.priceCents ?? 0 }));
  // Existing students keep their own prices; these are only the defaults for new applications.
  const updatedPhases = 0;
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: advisorId, action: "PHASE_PRICES_UPDATED", entity: "StandardPhasePrice", entityId: "standard", createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { prices: await getStandardPhasePrices(), updatedPhases };
}

export async function createStudentApplication(studentId: string, title: string, details: ApplicationStudyDetails) {
  if (!isValidStudyDetails(details)) return { error: "INVALID_DETAILS" as const };
  const advisorId = await findAdvisorForNewApplication(studentId);
  const startingPhases = await getStartingPhases(advisorId);
  if (process.env.NODE_ENV === "production") {
    const student = await prisma.user.findUnique({ where: { id: studentId }, select: { id: true, name: true, role: true } });
    if (!student || student.role !== "STUDENT") return { error: "STUDENT_NOT_FOUND" as const };
    const application = await prisma.$transaction(async (tx) => {
      const created = await tx.application.create({
        data: {
          studentId,
          advisorId,
          status: "DRAFT",
          title,
          destination: details.country,
          country: details.country,
          university: details.university,
          programme: details.programme ?? null,
          applicationDate: new Date(`${details.applicationDate}T00:00:00.000Z`),
          studyType: details.studyType,
          phases: { create: startingPhases.map((phase) => ({ ...phase, status: phase.order === 1 ? "CURRENT" as const : "LOCKED" as const })) },
        },
        select: { id: true },
      });
      if (advisorId) await tx.notification.create({ data: { userId: advisorId, title: "New application", message: `${student.name} started ${title}.` } });
      await tx.auditLog.create({ data: { actorId: studentId, action: "APPLICATION_CREATED", entity: "Application", entityId: created.id } });
      return created;
    });
    return { application };
  }

  const data = await readLocalData();
  const student = data.users.find((user) => user.id === studentId && user.role === "student");
  if (!student) return { error: "STUDENT_NOT_FOUND" as const };
  const applicationId = `application-${randomUUID()}`;
  data.applications.push({ id: applicationId, studentId, advisorId: advisorId ?? "", status: "DRAFT", title, destination: details.country, country: details.country, university: details.university, programme: details.programme, applicationDate: details.applicationDate, studyType: details.studyType, progress: 0 });
  startingPhases.forEach((phase) => data.phases.push({ id: `phase-${randomUUID()}`, applicationId, name: phase.name, order: phase.order, status: phase.order === 1 ? "CURRENT" : "LOCKED", priceCents: phase.priceCents }));
  if (advisorId) data.notifications.push({ id: `notification-${randomUUID()}`, userId: advisorId, title: "New application", message: `${student.name} started ${title}.`, read: false });
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: studentId, action: "APPLICATION_CREATED", entity: "Application", entityId: applicationId, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { application: { id: applicationId } };
}

export async function createStudentIntakeApplication(studentId: string, intake: StudentIntakeInput) {
  const advisorId = await findAdvisorForNewApplication(studentId);
  const startingPhases = await getStartingPhases(advisorId);
  const title = "Study application";
  if (process.env.NODE_ENV === "production") {
    const student = await prisma.user.findUnique({ where: { id: studentId }, select: { id: true, name: true, role: true } });
    if (!student || student.role !== "STUDENT") return { error: "STUDENT_NOT_FOUND" as const };
    const application = await prisma.$transaction(async (tx) => {
      const created = await tx.application.create({ data: { studentId, advisorId, status: "DRAFT", title, destination: "Italy", previousStudies: intake.previousStudies, languageCertifications: intake.languageCertifications, phases: { create: startingPhases.map((phase) => ({ ...phase, status: phase.order === 1 ? "CURRENT" as const : "LOCKED" as const })) } }, select: { id: true } });
      if (advisorId) await tx.notification.create({ data: { userId: advisorId, title: "New student intake", message: `${student.name} submitted general information and study history.` } });
      await tx.auditLog.create({ data: { actorId: studentId, action: "APPLICATION_INTAKE_CREATED", entity: "Application", entityId: created.id } });
      return created;
    });
    return { application };
  }
  const data = await readLocalData();
  const student = data.users.find((user) => user.id === studentId && user.role === "student");
  if (!student) return { error: "STUDENT_NOT_FOUND" as const };
  const applicationId = `application-${randomUUID()}`;
  data.applications.push({ id: applicationId, studentId, advisorId: advisorId ?? "", status: "DRAFT", title, destination: "Italy", previousStudies: intake.previousStudies, languageCertifications: intake.languageCertifications, progress: 0 });
  startingPhases.forEach((phase) => data.phases.push({ id: `phase-${randomUUID()}`, applicationId, name: phase.name, order: phase.order, status: phase.order === 1 ? "CURRENT" : "LOCKED", priceCents: phase.priceCents }));
  if (advisorId) data.notifications.push({ id: `notification-${randomUUID()}`, userId: advisorId, title: "New student intake", message: `${student.name} submitted general information and study history.`, read: false });
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: studentId, action: "APPLICATION_INTAKE_CREATED", entity: "Application", entityId: applicationId, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { application: { id: applicationId } };
}

export async function updateStudentApplicationDetails(applicationId: string, studentId: string, details: ApplicationStudyDetails) {
  if (!isValidStudyDetails(details)) return { error: "INVALID_DETAILS" as const };
  if (process.env.NODE_ENV === "production") {
    const existing = await prisma.application.findFirst({ where: { id: applicationId, studentId }, include: { student: { select: { name: true } } } });
    if (!existing) return { error: "NOT_FOUND" as const };
    if (existing.status === "COMPLETED") return { error: "LOCKED" as const };
    const updated = await prisma.$transaction(async (tx) => {
      const application = await tx.application.update({ where: { id: applicationId }, data: { destination: details.country, country: details.country, university: details.university, programme: details.programme ?? null, applicationDate: new Date(`${details.applicationDate}T00:00:00.000Z`), studyType: details.studyType } });
      if (application.advisorId) await tx.notification.create({ data: { userId: application.advisorId, title: "Study destination updated", message: `${existing.student.name} updated the study destination for ${application.title}.` } });
      await tx.auditLog.create({ data: { actorId: studentId, action: "APPLICATION_DETAILS_UPDATED", entity: "Application", entityId: application.id } });
      return application;
    });
    return { application: { id: updated.id, country: updated.country ?? "", university: updated.university ?? "", programme: updated.programme ?? undefined, applicationDate: formatDateOfBirth(updated.applicationDate) ?? "", studyType: updated.studyType ?? "" } };
  }
  const data = await readLocalData();
  const application = data.applications.find((item) => item.id === applicationId && item.studentId === studentId);
  if (!application) return { error: "NOT_FOUND" as const };
  if (application.status === "COMPLETED") return { error: "LOCKED" as const };
  const student = data.users.find((user) => user.id === studentId);
  application.destination = details.country;
  application.country = details.country;
  application.university = details.university;
  application.programme = details.programme;
  application.applicationDate = details.applicationDate;
  application.studyType = details.studyType;
  if (application.advisorId) data.notifications.push({ id: `notification-${randomUUID()}`, userId: application.advisorId, title: "Study destination updated", message: `${student?.name ?? "Your student"} updated the study destination for ${getApplicationTitle(application)}.`, read: false });
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: studentId, action: "APPLICATION_DETAILS_UPDATED", entity: "Application", entityId: application.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { application: { id: application.id, country: application.country, university: application.university, programme: application.programme, applicationDate: application.applicationDate, studyType: application.studyType } };
}

export type ActivityEntry = { id: string; actorId: string; actorName: string; actorRole: string; action: string; entity: string; entityId: string; createdAt: string; archiveReason?: string };

export async function getAdvisorActivity(advisorId: string, limit = 150): Promise<ActivityEntry[]> {
  if (process.env.NODE_ENV === "production") {
    const logs = await prisma.auditLog.findMany({ where: { OR: [{ actorId: advisorId }, { actor: { applications: { some: { advisorId } } } }] }, include: { actor: true }, orderBy: { createdAt: "desc" }, take: limit });
    return logs.map((log) => ({ id: log.id, actorId: log.actorId ?? "", actorName: log.actor?.name ?? "Portal user", actorRole: log.actor?.role === "STUDENT" ? "student" : "advisor_admin", action: log.action, entity: log.entity, entityId: log.entityId ?? "", createdAt: log.createdAt.toISOString(), archiveReason: log.action === "APPLICATION_ARCHIVED" ? archiveReasonFromMetadata(log.metadata) : undefined }));
  }
  const data = await readLocalData();
  const studentIds = new Set(data.applications.filter((application) => application.advisorId === advisorId).map((application) => application.studentId));
  return data.auditLogs.filter((log) => log.actorId === advisorId || studentIds.has(log.actorId)).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit).map((log) => {
    const actor = data.users.find((user) => user.id === log.actorId);
    return { id: log.id, actorId: log.actorId, actorName: actor?.name ?? "Portal user", actorRole: actor?.role ?? "student", action: log.action, entity: log.entity, entityId: log.entityId ?? "", createdAt: log.createdAt, archiveReason: log.action === "APPLICATION_ARCHIVED" ? archiveReasonFromMetadata(log.metadata) : undefined };
  });
}

/** The latest changes across the whole portal, for the IT admin. */
export async function getPlatformActivity(limit = 150): Promise<ActivityEntry[]> {
  if (process.env.NODE_ENV === "production") {
    const logs = await prisma.auditLog.findMany({ include: { actor: true }, orderBy: { createdAt: "desc" }, take: limit });
    return logs.map((log) => ({ id: log.id, actorId: log.actorId ?? "", actorName: log.actor?.name ?? "Portal user", actorRole: log.actor?.role === "STUDENT" ? "student" : log.actor?.role === "IT_ADMIN" ? "it_admin" : "advisor_admin", action: log.action, entity: log.entity, entityId: log.entityId ?? "", createdAt: log.createdAt.toISOString() }));
  }
  const data = await readLocalData();
  return data.auditLogs.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit).map((log) => {
    const actor = data.users.find((user) => user.id === log.actorId);
    return { id: log.id, actorId: log.actorId, actorName: actor?.name ?? "Portal user", actorRole: actor?.role ?? "student", action: log.action, entity: log.entity, entityId: log.entityId ?? "", createdAt: log.createdAt };
  });
}

export async function getAdvisorWorkspace(advisorId = "advisor-001", options: { includeArchived?: boolean } = {}) {
  const archivedFilter = options.includeArchived ? {} : { archivedAt: null };
  if (process.env.NODE_ENV === "production") {
    const [users, pendingDocuments, upcomingAppointments, notifications, auditLogs] = await Promise.all([
      prisma.user.findMany({ where: { role: "STUDENT", applications: { some: { advisorId, ...archivedFilter } } }, include: { applications: { where: { advisorId, ...archivedFilter }, include: { documents: true, payments: true, phases: true } } } }),
      prisma.document.findMany({ where: { status: "PENDING_REVIEW", application: { advisorId } } }),
      prisma.appointment.findMany({ where: { advisorId, status: "BOOKED", endsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } }),
      prisma.notification.findMany({ where: { userId: advisorId }, orderBy: { createdAt: "desc" }, take: 5 }),
      prisma.auditLog.findMany({ where: { OR: [{ actorId: advisorId }, { actor: { applications: { some: { advisorId } } } }] }, orderBy: { createdAt: "desc" }, take: 8 }),
    ]);
    const students = users.flatMap((student) => student.applications.map((application) => ({
      student: { id: student.id, name: student.name, email: student.email, role: "student" as const, avatarStorageKey: student.avatarStorageKey ?? undefined, phone: student.phone ?? undefined, city: student.city ?? undefined, dateOfBirth: formatDateOfBirth(student.dateOfBirth) },
      application: { archivedAt: application.archivedAt?.toISOString(), archiveReason: application.archiveReason ?? undefined, archiveNote: application.archiveNote ?? undefined, id: application.id, studentId: student.id, advisorId: application.advisorId ?? "", title: application.title, status: application.status, destination: application.destination, country: application.country ?? undefined, university: application.university ?? undefined, programme: application.programme ?? undefined, applicationDate: formatDateOfBirth(application.applicationDate), studyType: application.studyType ?? undefined, previousStudies: application.previousStudies ?? undefined, languageCertifications: application.languageCertifications ?? undefined, progress: application.phases.length ? Math.round(application.phases.filter((phase) => phase.status === "COMPLETED").length / application.phases.length * 100) : 0 },
      phases: application.phases.slice().sort((left, right) => left.order - right.order).map((phase) => ({ id: phase.id, applicationId: phase.applicationId, name: phase.name, order: phase.order, status: phase.status, priceCents: phase.priceCents, priceSharedAt: toIso(phase.priceSharedAt), priceShared: isPhasePriceShared(phase, application.payments) })),
      documents: application.documents.map((document) => ({ id: document.id, applicationId: document.applicationId, uploadedById: document.uploadedById, name: document.name, storageKey: document.storageKey, mimeType: document.mimeType, sizeBytes: document.sizeBytes, status: document.status, advisorNote: document.advisorNote })),
      payments: application.payments.map((payment) => ({ id: payment.id, applicationId: payment.applicationId, phaseId: payment.phaseId, amountCents: payment.amountCents, currency: payment.currency, status: payment.status, providerRef: payment.providerRef ?? undefined, advisorNote: payment.advisorNote ?? undefined, createdAt: payment.createdAt.toISOString(), paidAt: payment.paidAt?.toISOString() })),
    })));
    return { students, pendingDocuments: pendingDocuments.map((document) => ({ id: document.id, applicationId: document.applicationId, uploadedById: document.uploadedById, name: document.name, storageKey: document.storageKey, mimeType: document.mimeType, sizeBytes: document.sizeBytes, status: document.status, advisorNote: document.advisorNote })), upcomingAppointments: upcomingAppointments.map((appointment) => ({ id: appointment.id, applicationId: appointment.applicationId, studentId: appointment.studentId, advisorId: appointment.advisorId, startsAt: appointment.startsAt.toISOString(), endsAt: appointment.endsAt.toISOString(), status: appointment.status, meetingUrl: appointment.meetingUrl ?? undefined })), notifications: notifications.map((item) => ({ id: item.id, userId: item.userId, title: item.title, message: item.message, read: Boolean(item.readAt) })), auditLogs: auditLogs.map((log) => ({ id: log.id, actorId: log.actorId, action: log.action, entity: log.entity, entityId: log.entityId, createdAt: log.createdAt.toISOString() })) };
  }
  const data = await readLocalData();
  const assignedApplications = data.applications.filter((item) => item.advisorId === advisorId && (options.includeArchived || !item.archivedAt));
  const assignedApplicationIds = new Set(assignedApplications.map((application) => application.id));
  const students = assignedApplications.flatMap((application) => {
    const student = data.users.find((user) => user.id === application.studentId && user.role === "student");
    if (!student) return [];
    return [{ student: mapAssignedStudent(student), application: mapLocalApplication(application, data.phases), phases: data.phases.filter((phase) => phase.applicationId === application.id).sort((left, right) => left.order - right.order).map((phase) => ({ ...phase, priceShared: isPhasePriceShared(phase, data.payments) })), documents: data.documents.filter((document) => document.applicationId === application.id), payments: data.payments.filter((payment) => payment.applicationId === application.id) }];
  });
  return {
    students,
    pendingDocuments: data.documents.filter((document) => document.status === "PENDING_REVIEW" && assignedApplicationIds.has(document.applicationId)),
    upcomingAppointments: data.appointments.filter((appointment) => appointment.advisorId === advisorId && appointment.status === "BOOKED" && new Date(appointment.endsAt).getTime() > Date.now()).sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    notifications: data.notifications.filter((notification) => notification.userId === advisorId).slice(-5).reverse(),
    auditLogs: data.auditLogs.filter((log) => log.actorId === advisorId || assignedApplications.some((application) => application.studentId === log.actorId)).slice(-8).reverse(),
  };
}

export async function reviewDocument(documentId: string, status: "APPROVED" | "REJECTED", advisorNote?: string, advisorId = "advisor-001") {
  if (process.env.NODE_ENV === "production") {
    return prisma.$transaction(async (tx) => {
      const changed = await tx.document.updateMany({ where: { id: documentId, application: { advisorId } }, data: { status, advisorNote, reviewedAt: new Date(), reviewedById: advisorId } });
      if (!changed.count) return null;
      const document = await tx.document.findUnique({ where: { id: documentId } });
      if (!document) return null;
      await tx.notification.create({ data: { userId: document.uploadedById, title: "Document review updated", message: `${document.name} was ${status.toLowerCase()}.` } });
      await tx.auditLog.create({ data: { actorId: advisorId, action: `DOCUMENT_${status}`, entity: "Document", entityId: document.id } });
      return { id: document.id, applicationId: document.applicationId, uploadedById: document.uploadedById, name: document.name, storageKey: document.storageKey, mimeType: document.mimeType, sizeBytes: document.sizeBytes, status: document.status, advisorNote: document.advisorNote };
    });
  }
  const data = await readLocalData();
  const document = data.documents.find((item) => item.id === documentId);
  const application = data.applications.find((item) => item.id === document?.applicationId && item.advisorId === advisorId);
  if (!document || !application) return null;
  document.status = status;
  if (advisorNote) document.advisorNote = advisorNote;
  data.notifications.push({ id: `notification-${Date.now()}`, userId: document.uploadedById ?? "student-001", title: "Document review updated", message: `${document.name} was ${status.toLowerCase()}.`, read: false });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: advisorId, action: `DOCUMENT_${status}`, entity: "Document", entityId: document.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return document;
}

export type AdvisorPhaseUpdate = { priceCents?: number; status?: ApplicationPhaseStatus };

export async function updateAdvisorPhase(phaseId: string, input: AdvisorPhaseUpdate, advisorId: string) {
  if (process.env.NODE_ENV === "production") {
    const phase = await prisma.applicationPhase.findUnique({ where: { id: phaseId }, include: { application: true } });
    if (!phase || phase.application.advisorId !== advisorId) return { error: "NOT_FOUND" as const };
    type PhaseMutationResult =
      | { error: "NOT_FOUND" | "CURRENT_REQUIRED" | "INVALID_TRANSITION" }
      | { id: string; applicationId: string; name: string; order: number; status: ApplicationPhaseStatus; priceCents: number };
    let result: PhaseMutationResult;
    try {
      result = await prisma.$transaction(async (tx) => {
        const phases = await tx.applicationPhase.findMany({ where: { applicationId: phase.applicationId }, orderBy: { order: "asc" } });
        const target = phases.find((item) => item.id === phaseId);
        if (!target) return { error: "NOT_FOUND" as const };
        if (input.status === "LOCKED" && target.status === "CURRENT" && !phases.some((item) => item.id !== phaseId && item.status === "CURRENT")) return { error: "CURRENT_REQUIRED" as const };
        if (input.status === "COMPLETED" && target.status === "LOCKED") return { error: "INVALID_TRANSITION" as const };
        if (input.status === "LOCKED" && target.status === "COMPLETED") return { error: "INVALID_TRANSITION" as const };
        if (input.status === "CURRENT") {
          await tx.applicationPhase.updateMany({ where: { applicationId: phase.applicationId, order: { lt: target.order } }, data: { status: "COMPLETED" } });
          await tx.applicationPhase.updateMany({ where: { applicationId: phase.applicationId, order: { gt: target.order } }, data: { status: "LOCKED" } });
          return tx.applicationPhase.update({ where: { id: phaseId }, data: { status: "CURRENT" } });
        }
        if (input.status === "COMPLETED" && target.status === "CURRENT") {
          const nextPhase = phases.find((item) => item.order > target.order);
          const updated = await tx.applicationPhase.update({ where: { id: phaseId }, data: { status: "COMPLETED" } });
          if (nextPhase) {
            await tx.applicationPhase.updateMany({ where: { applicationId: phase.applicationId, order: { gt: nextPhase.order } }, data: { status: "LOCKED" } });
            await tx.applicationPhase.update({ where: { id: nextPhase.id }, data: { status: "CURRENT" } });
          }
          return updated;
        }
        return tx.applicationPhase.update({ where: { id: phaseId }, data: { status: input.status } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) return { error: "PHASE_CONFLICT" as const };
      throw error;
    }
    if ("error" in result) return result;
    await syncApplicationStatus(phase.applicationId);
    const phases = await prisma.applicationPhase.findMany({ where: { applicationId: phase.applicationId }, orderBy: { order: "asc" } });
    const action = input.status ? `PHASE_${input.status}` : "PHASE_UPDATED";
    const message = input.status ? `${result.name} is now ${input.status.toLowerCase()}.` : `${result.name} was updated by your advisor.`;
    await prisma.notification.create({ data: { userId: phase.application.studentId, title: "Application phase updated", message } });
    await prisma.auditLog.create({ data: { actorId: advisorId, action, entity: "ApplicationPhase", entityId: phaseId } });
    return { phase: serializePhase(result), phases: phases.map(serializePhase) };
  }
  const data = await readLocalData();
  const phase = data.phases.find((item) => item.id === phaseId);
  const application = data.applications.find((item) => item.id === phase?.applicationId && item.advisorId === advisorId);
  if (!phase || !application) return { error: "NOT_FOUND" as const };
  const applicationPhases = data.phases.filter((item) => item.applicationId === phase.applicationId).sort((left, right) => left.order - right.order);
  if (input.status === "LOCKED" && phase.status === "CURRENT" && !applicationPhases.some((item) => item.id !== phaseId && item.status === "CURRENT")) return { error: "CURRENT_REQUIRED" as const };
  if (input.status === "COMPLETED" && phase.status === "LOCKED") return { error: "INVALID_TRANSITION" as const };
  if (input.status === "LOCKED" && phase.status === "COMPLETED") return { error: "INVALID_TRANSITION" as const };
  if (input.status === "CURRENT") applicationPhases.forEach((item) => { item.status = item.id === phaseId ? "CURRENT" : item.order < phase.order ? "COMPLETED" : "LOCKED"; });
  else if (input.status === "COMPLETED" && phase.status === "CURRENT") {
    phase.status = "COMPLETED";
    const nextPhase = applicationPhases.find((item) => item.order > phase.order);
    if (nextPhase) applicationPhases.forEach((item) => { if (item.order > nextPhase.order) item.status = "LOCKED"; });
    if (nextPhase) nextPhase.status = "CURRENT";
  } else if (input.status !== undefined) phase.status = input.status;
  if (input.priceCents !== undefined) phase.priceCents = input.priceCents;
  syncLocalApplicationStatus(data, phase.applicationId);
  const action = input.status ? `PHASE_${input.status}` : "PHASE_UPDATED";
  const message = input.status ? `${phase.name} is now ${input.status.toLowerCase()}.` : `${phase.name} was updated by your advisor.`;
  data.notifications.push({ id: `notification-${Date.now()}`, userId: application.studentId, title: "Application phase updated", message, read: false });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: advisorId, action, entity: "ApplicationPhase", entityId: phase.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { phase: serializePhase(phase), phases: applicationPhases.map(serializePhase) };
}

export async function updateApplicationPhase(phaseId: string, status: "LOCKED" | "CURRENT" | "COMPLETED", advisorId: string) {
  const result = await updateAdvisorPhase(phaseId, { status }, advisorId);
  return "error" in result ? null : result.phase;
}

export async function moveApplicationToPhase(phaseId: string, advisorId: string) {
  if (process.env.NODE_ENV === "production") {
    const phase = await prisma.applicationPhase.findUnique({ where: { id: phaseId }, include: { application: true } });
    if (!phase || phase.application.advisorId !== advisorId) return null;
    const updated = await prisma.$transaction(async (tx) => {
      await tx.applicationPhase.updateMany({ where: { applicationId: phase.applicationId, order: { lt: phase.order } }, data: { status: "COMPLETED" } });
      await tx.applicationPhase.updateMany({ where: { applicationId: phase.applicationId, order: { gt: phase.order } }, data: { status: "LOCKED" } });
      return tx.applicationPhase.update({ where: { id: phase.id }, data: { status: "CURRENT" } });
    });
    await syncApplicationStatus(phase.applicationId);
    await prisma.notification.create({ data: { userId: phase.application.studentId, title: "Application journey updated", message: `${updated.name} is now the active phase.` } });
    await prisma.auditLog.create({ data: { actorId: advisorId, action: "PHASE_MOVED", entity: "ApplicationPhase", entityId: phaseId, metadata: JSON.stringify({ targetOrder: phase.order }) } });
    return { id: updated.id, applicationId: updated.applicationId, name: updated.name, order: updated.order, status: updated.status, priceCents: updated.priceCents };
  }
  const data = await readLocalData();
  const phase = data.phases.find((item) => item.id === phaseId);
  const application = data.applications.find((item) => item.id === phase?.applicationId && item.advisorId === advisorId);
  if (!phase || !application) return null;
  data.phases.filter((item) => item.applicationId === phase.applicationId).forEach((item) => { item.status = item.order < phase.order ? "COMPLETED" : item.order > phase.order ? "LOCKED" : "CURRENT"; });
  syncLocalApplicationStatus(data, phase.applicationId);
  data.notifications.push({ id: `notification-${Date.now()}`, userId: application.studentId, title: "Application journey updated", message: `${phase.name} is now the active phase.`, read: false });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: advisorId, action: "PHASE_MOVED", entity: "ApplicationPhase", entityId: phase.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return phase;
}

export async function requestStudentDocument(advisorId: string, applicationId: string, name: string, advisorNote?: string) {
  if (process.env.NODE_ENV === "production") {
    const application = await prisma.application.findFirst({ where: { id: applicationId, advisorId }, select: { id: true, studentId: true } });
    if (!application) return null;
    const document = await prisma.$transaction(async (tx) => {
      const created = await tx.document.create({ data: { applicationId, uploadedById: advisorId, name, storageKey: "", mimeType: "", sizeBytes: 0, status: "REQUIRED", advisorNote: advisorNote || null } });
      await tx.notification.create({ data: { userId: application.studentId, title: "Document requested", message: `Your advisor asked you to upload ${name}.` } });
      await tx.auditLog.create({ data: { actorId: advisorId, action: "DOCUMENT_REQUESTED", entity: "Document", entityId: created.id } });
      return created;
    });
    return { id: document.id, applicationId, name, status: "REQUIRED" };
  }
  const data = await readLocalData();
  const application = data.applications.find((item) => item.id === applicationId && item.advisorId === advisorId);
  if (!application) return null;
  const id = `document-${randomUUID()}`;
  data.documents.push({ id, applicationId, uploadedById: advisorId, name, status: "REQUIRED", ...(advisorNote ? { advisorNote } : {}) });
  data.notifications.push({ id: `notification-${randomUUID()}`, userId: application.studentId, title: "Document requested", message: `Your advisor asked you to upload ${name}.`, read: false });
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: advisorId, action: "DOCUMENT_REQUESTED", entity: "Document", entityId: id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { id, applicationId, name, status: "REQUIRED" };
}

export async function getRequestedDocument(documentId: string, studentId: string, applicationId: string) {
  if (process.env.NODE_ENV === "production") {
    const document = await prisma.document.findFirst({ where: { id: documentId, applicationId, status: "REQUIRED", application: { studentId } }, select: { id: true, name: true } });
    return document;
  }
  const data = await readLocalData();
  const application = data.applications.find((item) => item.id === applicationId && item.studentId === studentId);
  const document = application ? data.documents.find((item) => item.id === documentId && item.applicationId === applicationId && item.status === "REQUIRED") : undefined;
  return document ? { id: document.id, name: document.name } : null;
}

export async function fulfilRequestedDocument(documentId: string, studentId: string, upload: { storageKey: string; mimeType: string; sizeBytes: number }) {
  if (process.env.NODE_ENV === "production") {
    const document = await prisma.$transaction(async (tx) => {
      const claimed = await tx.document.updateMany({ where: { id: documentId, status: "REQUIRED", application: { studentId } }, data: { uploadedById: studentId, storageKey: upload.storageKey, mimeType: upload.mimeType, sizeBytes: upload.sizeBytes, status: "PENDING_REVIEW" } });
      if (!claimed.count) return null;
      const updated = await tx.document.findUnique({ where: { id: documentId }, include: { application: { select: { advisorId: true } } } });
      if (updated?.application.advisorId) await tx.notification.create({ data: { userId: updated.application.advisorId, title: "Requested document uploaded", message: `${updated.name} is ready for review.` } });
      await tx.auditLog.create({ data: { actorId: studentId, action: "DOCUMENT_UPLOADED", entity: "Document", entityId: documentId } });
      return updated;
    });
    return document ? { id: document.id, name: document.name } : null;
  }
  const data = await readLocalData();
  const document = data.documents.find((item) => item.id === documentId && item.status === "REQUIRED");
  const application = data.applications.find((item) => item.id === document?.applicationId && item.studentId === studentId);
  if (!document || !application) return null;
  Object.assign(document, { uploadedById: studentId, storageKey: upload.storageKey, mimeType: upload.mimeType, sizeBytes: upload.sizeBytes, status: "PENDING_REVIEW" });
  if (application.advisorId) data.notifications.push({ id: `notification-${randomUUID()}`, userId: application.advisorId, title: "Requested document uploaded", message: `${document.name} is ready for review.`, read: false });
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: studentId, action: "DOCUMENT_UPLOADED", entity: "Document", entityId: documentId, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { id: document.id, name: document.name };
}

export async function addDocument(document: LocalData["documents"][number]): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    await prisma.document.create({ data: { id: document.id, applicationId: document.applicationId, uploadedById: document.uploadedById ?? "", name: document.name, storageKey: document.storageKey ?? "", mimeType: document.mimeType ?? "application/octet-stream", sizeBytes: document.sizeBytes ?? 0, status: "PENDING_REVIEW" } });
    const advisor = await prisma.application.findUnique({ where: { id: document.applicationId }, select: { advisorId: true } });
    if (advisor?.advisorId) await prisma.notification.create({ data: { userId: advisor.advisorId, title: "New document uploaded", message: `${document.name} is ready for review.` } });
    await prisma.auditLog.create({ data: { actorId: document.uploadedById ?? "", action: "DOCUMENT_UPLOADED", entity: "Document", entityId: document.id } });
    return;
  }
  const data = await readLocalData();
  data.documents.push(document);
  const application = data.applications.find((item) => item.id === document.applicationId);
  if (application?.advisorId) data.notifications.push({ id: `notification-${Date.now()}`, userId: application.advisorId, title: "New document uploaded", message: `${document.name} is ready for review.`, read: false });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: document.uploadedById ?? "student-001", action: "DOCUMENT_UPLOADED", entity: "Document", entityId: document.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
}

export async function getStudentAppointments(studentId: string, applicationId?: string) {
  if (process.env.NODE_ENV === "production") return prisma.appointment.findMany({ where: { studentId, status: "BOOKED", ...(applicationId ? { applicationId } : {}) }, orderBy: { startsAt: "asc" } }).then((items) => items.map((item) => ({ id: item.id, applicationId: item.applicationId, studentId: item.studentId, advisorId: item.advisorId, startsAt: item.startsAt.toISOString(), endsAt: item.endsAt.toISOString(), status: item.status, meetingUrl: item.meetingUrl ?? undefined })));
  const data = await readLocalData();
  return data.appointments.filter((appointment) => appointment.studentId === studentId && appointment.status === "BOOKED" && (!applicationId || appointment.applicationId === applicationId));
}

export async function getAdvisorBookedAppointments(advisorId: string) {
  if (process.env.NODE_ENV === "production") return prisma.appointment.findMany({ where: { advisorId, status: "BOOKED", startsAt: { gte: new Date() } }, select: { startsAt: true, endsAt: true } }).then((items) => items.map((item) => ({ startsAt: item.startsAt.toISOString(), endsAt: item.endsAt.toISOString() })));
  const data = await readLocalData();
  return data.appointments.filter((appointment) => appointment.advisorId === advisorId && appointment.status === "BOOKED" && new Date(appointment.startsAt).getTime() >= Date.now()).map((appointment) => ({ startsAt: appointment.startsAt, endsAt: appointment.endsAt }));
}

export async function cancelAppointment(appointmentId: string, studentId: string) {
  if (process.env.NODE_ENV === "production") {
    const appointment = await prisma.appointment.findFirst({ where: { id: appointmentId, studentId, status: "BOOKED" } });
    if (!appointment) return { error: "Appointment not found" as const };
    if (appointment.startsAt.getTime() - Date.now() < 24 * 60 * 60 * 1000) return { error: "Appointments can only be cancelled 24 hours in advance" as const };
    const updated = await prisma.appointment.update({ where: { id: appointment.id }, data: { status: "CANCELLED" } });
    await removeMeetEvent(appointment);
    await prisma.notification.create({ data: { userId: appointment.advisorId, title: "Appointment cancelled", message: "A student cancelled a consulting call.", relatedType: "Appointment", relatedId: appointment.id } });
    await prisma.auditLog.create({ data: { actorId: studentId, action: "APPOINTMENT_CANCELLED", entity: "Appointment", entityId: appointment.id } });
    return { appointment: { id: updated.id, applicationId: updated.applicationId, studentId: updated.studentId, advisorId: updated.advisorId, startsAt: updated.startsAt.toISOString(), endsAt: updated.endsAt.toISOString(), status: updated.status } };
  }
  const data = await readLocalData();
  const appointment = data.appointments.find((item) => item.id === appointmentId && item.studentId === studentId && item.status === "BOOKED");
  if (!appointment) return { error: "Appointment not found" as const };
  if (new Date(appointment.startsAt).getTime() - Date.now() < 24 * 60 * 60 * 1000) return { error: "Appointments can only be cancelled 24 hours in advance" as const };
  appointment.status = "CANCELLED";
  data.notifications.push({ id: `notification-${Date.now()}`, userId: appointment.advisorId, title: "Appointment cancelled", message: "A student cancelled a consulting call.", read: false, relatedType: "Appointment", relatedId: appointment.id });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: studentId, action: "APPOINTMENT_CANCELLED", entity: "Appointment", entityId: appointment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  await removeMeetEvent(appointment);
  return { appointment };
}

export async function cancelAdvisorAppointment(appointmentId: string, advisorId: string) {
  if (process.env.NODE_ENV === "production") {
    const appointment = await prisma.appointment.findFirst({ where: { id: appointmentId, advisorId, status: "BOOKED" } });
    if (!appointment) return { error: "Appointment not found" as const };
    const updated = await prisma.appointment.update({ where: { id: appointment.id }, data: { status: "CANCELLED" } });
    await removeMeetEvent(appointment);
    await prisma.notification.create({ data: { userId: appointment.studentId, title: "Appointment cancelled", message: "Your advisor cancelled the consulting call. Please book another available slot.", relatedType: "Appointment", relatedId: appointment.id } });
    await prisma.auditLog.create({ data: { actorId: advisorId, action: "APPOINTMENT_CANCELLED", entity: "Appointment", entityId: appointment.id } });
    return { appointment: { id: updated.id, applicationId: updated.applicationId, studentId: updated.studentId, advisorId: updated.advisorId, startsAt: updated.startsAt.toISOString(), endsAt: updated.endsAt.toISOString(), status: updated.status } };
  }
  const data = await readLocalData();
  const appointment = data.appointments.find((item) => item.id === appointmentId && item.advisorId === advisorId && item.status === "BOOKED");
  if (!appointment) return { error: "Appointment not found" as const };
  appointment.status = "CANCELLED";
  data.notifications.push({ id: `notification-${Date.now()}`, userId: appointment.studentId, title: "Appointment cancelled", message: "Your advisor cancelled the consulting call. Please book another available slot.", read: false, relatedType: "Appointment", relatedId: appointment.id });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: advisorId, action: "APPOINTMENT_CANCELLED", entity: "Appointment", entityId: appointment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  await removeMeetEvent(appointment);
  return { appointment };
}

export async function bookAppointment(input: { studentId: string; applicationId?: string; startsAt: string; endsAt: string; scheduledByAdvisorId?: string }) {
  const result = await insertAppointment(input);
  if (!("appointment" in result) || !result.appointment) return result;
  // After the booking is saved: add a Google Meet link when the advisor has
  // connected Google, then notify the advisor and the student with it.
  const meetingUrl = await announceBookedCall(result.appointment.id, input.scheduledByAdvisorId ? "advisor" : "student");
  return { ...result, appointment: { ...result.appointment, meetingUrl: meetingUrl ?? undefined } };
}

async function insertAppointment(input: { studentId: string; applicationId?: string; startsAt: string; endsAt: string; scheduledByAdvisorId?: string }) {
  if (process.env.NODE_ENV === "production") {
    try {
      return await prisma.$transaction(async (tx) => {
        const application = await tx.application.findFirst({ where: { studentId: input.studentId, ...(input.applicationId ? { id: input.applicationId } : {}), ...(input.scheduledByAdvisorId ? { advisorId: input.scheduledByAdvisorId } : {}) }, orderBy: { updatedAt: "desc" } });
        if (!application || !application.advisorId) return { conflict: false as const, error: "Application not found" };
        const advisorId = application.advisorId;
        const conflict = await tx.appointment.findFirst({ where: { status: "BOOKED", OR: [{ advisorId }, { studentId: input.studentId }], startsAt: { lt: new Date(input.endsAt) }, endsAt: { gt: new Date(input.startsAt) } } });
        if (conflict) return { conflict: true as const };
        const appointment = await tx.appointment.create({ data: { applicationId: application.id, studentId: input.studentId, advisorId: application.advisorId, startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt), status: "BOOKED" } });
        await tx.auditLog.create({ data: { actorId: input.scheduledByAdvisorId ?? input.studentId, action: input.scheduledByAdvisorId ? "APPOINTMENT_SCHEDULED" : "APPOINTMENT_BOOKED", entity: "Appointment", entityId: appointment.id } });
        return { conflict: false as const, appointment: { id: appointment.id, applicationId: appointment.applicationId, studentId: appointment.studentId, advisorId: appointment.advisorId, startsAt: appointment.startsAt.toISOString(), endsAt: appointment.endsAt.toISOString(), status: appointment.status } };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { conflict: true as const };
      throw error;
    }
  }
  const data = await readLocalData();
  const applications = data.applications.filter((item) => item.studentId === input.studentId);
  const application = (input.applicationId ? applications.find((item) => item.id === input.applicationId) : undefined) ?? applications[applications.length - 1];
  if (!application || !application.advisorId || (input.scheduledByAdvisorId && application.advisorId !== input.scheduledByAdvisorId)) return { conflict: false as const, error: "Application not found" };
  const start = new Date(input.startsAt);
  const end = new Date(input.endsAt);
  const conflict = data.appointments.some((appointment) => appointment.status === "BOOKED" && (appointment.advisorId === application.advisorId || appointment.studentId === input.studentId) && new Date(appointment.startsAt) < end && new Date(appointment.endsAt) > start);
  if (conflict) return { conflict: true as const };
  const appointment = { id: `appointment-${Date.now()}`, applicationId: application.id, studentId: input.studentId, advisorId: application.advisorId, startsAt: input.startsAt, endsAt: input.endsAt, status: "BOOKED" as const };
  data.appointments.push(appointment);
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: input.scheduledByAdvisorId ?? input.studentId, action: input.scheduledByAdvisorId ? "APPOINTMENT_SCHEDULED" : "APPOINTMENT_BOOKED", entity: "Appointment", entityId: appointment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { conflict: false as const, appointment };
}

export async function getStudentPayments(studentId: string, applicationId?: string) {
  if (process.env.NODE_ENV === "production") {
    const application = await prisma.application.findFirst({ where: { studentId, ...(applicationId ? { id: applicationId } : {}) }, orderBy: { updatedAt: "desc" } });
    if (!application) return { payments: [], phases: [] };
    const [payments, phases] = await Promise.all([prisma.payment.findMany({ where: { applicationId: application.id } }), prisma.applicationPhase.findMany({ where: { applicationId: application.id }, orderBy: { order: "asc" } })]);
    return { payments: payments.map(serializePayment), phases: phases.map((item) => toStudentPhase(item, payments)) };
  }
  const data = await readLocalData();
  const applications = data.applications.filter((item) => item.studentId === studentId);
  const application = (applicationId ? applications.find((item) => item.id === applicationId) : undefined) ?? applications[applications.length - 1];
  if (!application) return { payments: [], phases: [] };
  const payments = data.payments.filter((payment) => payment.applicationId === application.id);
  return { payments: payments.map(serializeLocalPayment), phases: data.phases.filter((phase) => phase.applicationId === application.id).sort((left, right) => left.order - right.order).map((phase) => toStudentPhase(phase, payments)) };
}

type EditablePayment = { status: string; providerRef?: string | null; paidAt?: string | Date | null };

export function canAdvisorManagePayment(payment: EditablePayment, localTest = process.env.NODE_ENV !== "production" && getPaymentMode() === "local-test") {
  return !payment.providerRef && !payment.paidAt && (payment.status === "REQUIRES_PAYMENT" || payment.status === "FAILED" || localTest && payment.status === "PROCESSING");
}

type AdvisorPaymentError = { error: "NOT_FOUND" | "LOCKED" };
type AdvisorPaymentUpdate = { amountCents: number; advisorNote: string };

export async function updateAdvisorPayment(paymentId: string, advisorId: string, update: AdvisorPaymentUpdate): Promise<{ payment: { id: string; amountCents: number; advisorNote?: string } } | AdvisorPaymentError> {
  const advisorNote = update.advisorNote.trim();
  if (process.env.NODE_ENV === "production") {
    const existing = await prisma.payment.findFirst({ where: { id: paymentId, application: { advisorId } }, include: { application: true } });
    if (!existing) return { error: "NOT_FOUND" };
    if (!canAdvisorManagePayment(existing, false)) return { error: "LOCKED" };
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({ where: { id: paymentId, application: { advisorId }, status: { in: ["REQUIRES_PAYMENT", "FAILED"] }, providerRef: null, paidAt: null }, data: { amountCents: update.amountCents, advisorNote: advisorNote || null } });
      if (!claimed.count) return { error: "LOCKED" as const };
      await tx.auditLog.create({ data: { actorId: advisorId, action: "PAYMENT_UPDATED", entity: "Payment", entityId: paymentId, metadata: JSON.stringify({ previousAmountCents: existing.amountCents, amountCents: update.amountCents, applicationId: existing.applicationId }) } });
      if (existing.amountCents !== update.amountCents) await tx.notification.create({ data: { userId: existing.application.studentId, title: "Payment amount updated", message: "Your advisor updated a pending payment amount." } });
      return { payment: { id: paymentId, amountCents: update.amountCents, advisorNote: advisorNote || undefined } };
    });
  }
  const data = await readLocalData();
  const payment = data.payments.find((item) => item.id === paymentId);
  const application = data.applications.find((item) => item.id === payment?.applicationId && item.advisorId === advisorId);
  if (!payment || !application) return { error: "NOT_FOUND" };
  if (!canAdvisorManagePayment(payment)) return { error: "LOCKED" };
  const previousAmountCents = payment.amountCents;
  payment.amountCents = update.amountCents;
  payment.advisorNote = advisorNote || undefined;
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: advisorId, action: "PAYMENT_UPDATED", entity: "Payment", entityId: paymentId, createdAt: new Date().toISOString() });
  if (previousAmountCents !== update.amountCents) data.notifications.push({ id: `notification-${randomUUID()}`, userId: application.studentId, title: "Payment amount updated", message: "Your advisor updated a pending payment amount.", read: false });
  await saveLocalData(data);
  return { payment: { id: paymentId, amountCents: payment.amountCents, advisorNote: payment.advisorNote } };
}

export async function deleteAdvisorPayment(paymentId: string, advisorId: string): Promise<{ deleted: true } | AdvisorPaymentError> {
  if (process.env.NODE_ENV === "production") {
    const existing = await prisma.payment.findFirst({ where: { id: paymentId, application: { advisorId } }, include: { application: true } });
    if (!existing) return { error: "NOT_FOUND" };
    if (!canAdvisorManagePayment(existing, false)) return { error: "LOCKED" };
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.deleteMany({ where: { id: paymentId, application: { advisorId }, status: { in: ["REQUIRES_PAYMENT", "FAILED"] }, providerRef: null, paidAt: null } });
      if (!claimed.count) return { error: "LOCKED" as const };
      await tx.auditLog.create({ data: { actorId: advisorId, action: "PAYMENT_DELETED", entity: "Payment", entityId: paymentId, metadata: JSON.stringify({ applicationId: existing.applicationId, phaseId: existing.phaseId, amountCents: existing.amountCents, currency: existing.currency, status: existing.status }) } });
      await tx.notification.create({ data: { userId: existing.application.studentId, title: "Payment record updated", message: "Your advisor removed an unpaid payment record." } });
      return { deleted: true as const };
    });
  }
  const data = await readLocalData();
  const payment = data.payments.find((item) => item.id === paymentId);
  const application = data.applications.find((item) => item.id === payment?.applicationId && item.advisorId === advisorId);
  if (!payment || !application) return { error: "NOT_FOUND" };
  if (!canAdvisorManagePayment(payment)) return { error: "LOCKED" };
  data.payments = data.payments.filter((item) => item.id !== paymentId);
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: advisorId, action: "PAYMENT_DELETED", entity: "Payment", entityId: paymentId, createdAt: new Date().toISOString() });
  data.notifications.push({ id: `notification-${randomUUID()}`, userId: application.studentId, title: "Payment record updated", message: "Your advisor removed an unpaid payment record.", read: false });
  await saveLocalData(data);
  return { deleted: true };
}

export async function createPhasePayment(studentId: string, applicationId?: string) {
  if (process.env.NODE_ENV === "production") {
    const application = await prisma.application.findFirst({ where: { studentId, ...(applicationId ? { id: applicationId } : {}) }, orderBy: { updatedAt: "desc" } });
    const phase = application ? await prisma.applicationPhase.findFirst({ where: { applicationId: application.id, status: "CURRENT" } }) : null;
    if (!application || !phase || phase.priceCents <= 0) return null;
    try {
      return await prisma.$transaction(async (tx) => {
        const phase = await tx.applicationPhase.findFirst({ where: { applicationId: application.id, status: "CURRENT" } });
        if (!phase || phase.priceCents <= 0) return null;
        const existing = await tx.payment.findFirst({ where: { phaseId: phase.id, status: { notIn: ["FAILED", "REFUNDED"] } } });
        if (existing) return serializePayment(existing);
        // Checkout is refused until the advisor has shared this phase's price.
        if (!phase.priceSharedAt) return null;
        const payment = await tx.payment.create({ data: { applicationId: application.id, phaseId: phase.id, amountCents: phase.priceCents, currency: "EUR", status: "PROCESSING" } });
        await tx.auditLog.create({ data: { actorId: studentId, action: "PAYMENT_STARTED", entity: "Payment", entityId: payment.id } });
        return serializePayment(payment);
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        const existing = await prisma.payment.findFirst({ where: { applicationId: application.id, phase: { is: { status: "CURRENT" } }, status: { notIn: ["FAILED", "REFUNDED"] } } });
        if (existing) return serializePayment(existing);
      }
      throw error;
    }
  }
  const data = await readLocalData();
  const applications = data.applications.filter((item) => item.studentId === studentId);
  const application = (applicationId ? applications.find((item) => item.id === applicationId) : undefined) ?? applications[applications.length - 1];
  const phase = data.phases.find((item) => item.applicationId === application?.id && item.status === "CURRENT");
  if (!application || !phase || phase.priceCents <= 0) return null;
  const existing = data.payments.find((payment) => payment.phaseId === phase.id && payment.status !== "FAILED" && payment.status !== "REFUNDED");
  if (existing) return serializeLocalPayment(existing);
  if (!phase.priceSharedAt) return null;
  const payment = { id: `payment-${Date.now()}`, applicationId: application.id, phaseId: phase.id, amountCents: phase.priceCents, currency: "EUR", status: "PROCESSING" as const, createdAt: new Date().toISOString() };
  data.payments.push(payment);
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: studentId, action: "PAYMENT_STARTED", entity: "Payment", entityId: payment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return serializeLocalPayment(payment);
}

export async function failPhasePayment(paymentId: string, studentId?: string) {
  if (process.env.NODE_ENV === "production") {
    const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { application: true } });
    if (!payment || (studentId && payment.application.studentId !== studentId) || payment.status !== "PROCESSING") return null;
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({ where: { id: payment.id, status: "PROCESSING" }, data: { status: "FAILED" } });
      if (!claimed.count) return tx.payment.findUnique({ where: { id: payment.id } });
      await tx.auditLog.create({ data: { actorId: payment.application.studentId, action: "PAYMENT_FAILED", entity: "Payment", entityId: payment.id } });
      return tx.payment.findUnique({ where: { id: payment.id } });
    });
    return updated ? { id: updated.id, status: updated.status } : null;
  }
  const data = await readLocalData();
  const payment = data.payments.find((item) => item.id === paymentId);
  const application = data.applications.find((item) => item.id === payment?.applicationId);
  if (studentId && application?.studentId !== studentId) return null;
  if (!payment || !application || payment.status !== "PROCESSING") return null;
  payment.status = "FAILED";
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: application.studentId, action: "PAYMENT_FAILED", entity: "Payment", entityId: payment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { id: payment.id, status: payment.status };
}

type PaymentCompletion = { providerRef?: string; amountCents?: number; currency?: string };

export async function completePhasePayment(paymentId: string, studentId?: string, completion?: PaymentCompletion) {
  if (process.env.NODE_ENV === "production") {
    const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { application: true, phase: true } });
    if (!payment || (studentId && payment.application.studentId !== studentId)) return null;
    if (payment.status === "PAID") return { id: payment.id, applicationId: payment.applicationId, phaseId: payment.phaseId, amountCents: payment.amountCents, currency: payment.currency, status: payment.status, createdAt: payment.createdAt.toISOString(), paidAt: payment.paidAt?.toISOString() };
    if (payment.status !== "PROCESSING") return null;
    if (completion?.amountCents !== undefined && completion.amountCents !== payment.amountCents) return null;
    if (completion?.currency && completion.currency.toLowerCase() !== payment.currency.toLowerCase()) return null;
    if (completion?.providerRef && payment.providerRef && completion.providerRef !== payment.providerRef) return null;
    const paidAt = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({ where: { id: payment.id, status: "PROCESSING" }, data: { status: "PAID", paidAt, providerRef: completion?.providerRef ?? undefined } });
      if (!claimed.count) return tx.payment.findUnique({ where: { id: payment.id } });
      const nextPhase = await tx.applicationPhase.findFirst({ where: { applicationId: payment.applicationId, order: payment.phase.order + 1 } });
      await tx.applicationPhase.update({ where: { id: payment.phaseId }, data: { status: "COMPLETED" } });
      if (nextPhase) await tx.applicationPhase.update({ where: { id: nextPhase.id }, data: { status: "CURRENT" } });
      await tx.notification.create({ data: { userId: payment.application.studentId, title: "Payment confirmed", message: "Your next application phase is now active." } });
      if (payment.application.advisorId) await tx.notification.create({ data: { userId: payment.application.advisorId, title: "Payment received", message: "A student payment activated a new phase." } });
      await tx.auditLog.create({ data: { actorId: payment.application.studentId, action: "PAYMENT_COMPLETED", entity: "Payment", entityId: payment.id } });
      return tx.payment.findUnique({ where: { id: payment.id } });
    });
    await syncApplicationStatus(payment.applicationId);
    return updated ? serializePayment(updated) : null;
  }
  const data = await readLocalData();
  const payment = data.payments.find((item) => item.id === paymentId);
  if (!payment) return null;
  const application = data.applications.find((item) => item.id === payment.applicationId);
  if (studentId && application?.studentId !== studentId) return null;
  if (payment.status === "PAID") return serializeLocalPayment(payment);
  if (payment.status !== "PROCESSING") return null;
  payment.status = "PAID";
  payment.paidAt = new Date().toISOString();
  const phase = data.phases.find((item) => item.id === payment.phaseId);
  if (phase) phase.status = "COMPLETED";
  const nextPhase = data.phases.find((item) => item.applicationId === payment.applicationId && item.order === (phase?.order ?? 0) + 1);
  if (nextPhase) nextPhase.status = "CURRENT";
  syncLocalApplicationStatus(data, payment.applicationId);
  data.notifications.push({ id: `notification-${Date.now()}`, userId: application?.studentId ?? "", title: "Payment confirmed", message: "Your next application phase is now active.", read: false });
  if (application?.advisorId) data.notifications.push({ id: `notification-${Date.now() + 1}`, userId: application.advisorId, title: "Payment received", message: "A student payment activated a new phase.", read: false });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: application?.studentId ?? "", action: "PAYMENT_COMPLETED", entity: "Payment", entityId: payment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return serializeLocalPayment(payment);
}

export async function getUserNotifications(userId: string) {
  if (process.env.NODE_ENV === "production") return prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }).then((items) => items.map((item) => ({ id: item.id, userId: item.userId, title: item.title, message: item.message, read: Boolean(item.readAt), relatedType: item.relatedType ?? undefined, createdAt: item.createdAt.toISOString() as string | undefined })));
  const data = await readLocalData();
  return data.notifications.filter((notification) => notification.userId === userId).map((notification) => ({ ...notification, createdAt: undefined as string | undefined })).sort((a, b) => b.id.localeCompare(a.id));
}

export async function getUnreadMessageCount(userId: string) {
  if (process.env.NODE_ENV === "production") return prisma.message.count({ where: { recipientId: userId, readAt: null } });
  const data = await readLocalData();
  return data.messages.filter((message) => message.recipientId === userId && !message.read).length;
}

function mapLocalMessage(message: LocalData["messages"][number], data: LocalData): PortalMessage {
  const sender = data.users.find((user) => user.id === message.senderId);
  return { id: message.id, applicationId: message.applicationId, senderId: message.senderId, senderName: sender?.name ?? "Portal user", senderRole: sender?.role ?? "student", recipientId: message.recipientId, body: message.body, read: message.read, createdAt: message.createdAt };
}

// One conversation per student–advisor pair: every message between the two people,
// whichever application it was originally sent on.
function sortConversationsByActivity<T extends { messages: PortalMessage[]; updatedAt: string }>(items: T[]) {
  const lastActivity = (item: T) => item.messages[item.messages.length - 1]?.createdAt ?? item.updatedAt;
  return items.sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)));
}

function mapPrismaMessage(message: { id: string; applicationId: string; senderId: string; recipientId: string; body: string; readAt: Date | null; createdAt: Date; sender: { name: string; role: string } }): PortalMessage {
  return { id: message.id, applicationId: message.applicationId, senderId: message.senderId, senderName: message.sender.name, senderRole: message.sender.role === "STUDENT" ? "student" : "advisor_admin", recipientId: message.recipientId, body: message.body, read: Boolean(message.readAt), createdAt: message.createdAt.toISOString() };
}

export async function getStudentMessages(studentId: string, applicationId?: string): Promise<PortalMessage[]> {
  if (process.env.NODE_ENV === "production") {
    const application = await prisma.application.findFirst({ where: { studentId, advisorId: { not: null }, ...(applicationId ? { id: applicationId } : {}) }, orderBy: { updatedAt: "desc" } });
    if (!application?.advisorId) return [];
    const advisorId = application.advisorId;
    const messages = await prisma.message.findMany({ where: { applicationId: application.id }, include: { sender: true }, orderBy: { createdAt: "asc" } });
    return messages.map(mapPrismaMessage);
  }
  const data = await readLocalData();
  const applications = data.applications.filter((item) => item.studentId === studentId && item.advisorId);
  const application = (applicationId ? applications.find((item) => item.id === applicationId) : undefined) ?? applications[applications.length - 1];
  if (!application) return [];
  const advisorId = application.advisorId;
  return data.messages.filter((message) => (message.senderId === studentId && message.recipientId === advisorId) || (message.senderId === advisorId && message.recipientId === studentId)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((message) => mapLocalMessage(message, data));
}

export type AdvisorConversation = { studentId: string; applicationId: string; applicationCount: number; student: { id: string; name: string; email: string; hasPhoto: boolean }; advisor?: { id: string; name: string; email: string; hasPhoto: boolean }; messages: PortalMessage[] };

function mergeAdminConversations(items: AdvisorConversation[]): AdvisorConversation[] {
  const grouped = new Map<string, AdvisorConversation>();
  for (const item of items) {
    const existing = grouped.get(item.studentId);
    if (!existing) { grouped.set(item.studentId, { ...item, messages: [...item.messages] }); continue; }
    existing.applicationCount += item.applicationCount;
    existing.messages = [...existing.messages, ...item.messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (item.messages[item.messages.length - 1]?.createdAt > (existing.messages[existing.messages.length - 1]?.createdAt ?? "")) existing.applicationId = item.applicationId;
  }
  return [...grouped.values()].sort((a, b) => (b.messages[b.messages.length - 1]?.createdAt ?? "").localeCompare(a.messages[a.messages.length - 1]?.createdAt ?? ""));
}

export async function getAdvisorConversations(advisorId: string): Promise<AdvisorConversation[]> {
  if (process.env.NODE_ENV === "production") {
    const applications = await prisma.application.findMany({ where: { advisorId }, include: { student: true }, orderBy: { updatedAt: "desc" } });
    const studentIds = [...new Set(applications.map((application) => application.studentId))];
    const messages = applications.length ? await prisma.message.findMany({ where: { applicationId: { in: applications.map((application) => application.id) } }, include: { sender: true }, orderBy: { createdAt: "asc" } }) : [];
    return sortConversationsByActivity(studentIds.map((studentId) => {
      const studentApplications = applications.filter((application) => application.studentId === studentId);
      const latest = studentApplications[0];
      return { studentId, applicationId: latest.id, applicationCount: studentApplications.length, updatedAt: latest.updatedAt.toISOString(), student: { id: latest.student.id, name: latest.student.name, email: latest.student.email, hasPhoto: Boolean(latest.student.avatarStorageKey) }, messages: messages.filter((message) => studentApplications.some((application) => application.id === message.applicationId)).map(mapPrismaMessage) };
    })).map(({ updatedAt: _updatedAt, ...conversation }) => conversation);
  }
  const data = await readLocalData();
  const applications = data.applications.filter((application) => application.advisorId === advisorId);
  const studentIds = [...new Set(applications.map((application) => application.studentId))];
  return sortConversationsByActivity(studentIds.map((studentId) => {
    const studentApplications = applications.filter((application) => application.studentId === studentId);
    const latest = studentApplications[studentApplications.length - 1];
    const student = data.users.find((user) => user.id === studentId);
    return { studentId, applicationId: latest.id, applicationCount: studentApplications.length, updatedAt: "", student: { id: studentId, name: student?.name ?? "Student", email: student?.email ?? "", hasPhoto: Boolean(student?.avatarStorageKey) }, messages: data.messages.filter((message) => studentApplications.some((application) => application.id === message.applicationId)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((message) => mapLocalMessage(message, data)) };
  })).map(({ updatedAt: _updatedAt, ...conversation }) => conversation);
}

export async function getAdminConversations(): Promise<AdvisorConversation[]> {
  if (process.env.NODE_ENV === "production") {
    const applications = await prisma.application.findMany({ where: { advisorId: { not: null } }, include: { student: true, advisor: true }, orderBy: { updatedAt: "desc" } });
    const applicationIds = applications.map((application) => application.id);
    const messages = applicationIds.length ? await prisma.message.findMany({ where: { applicationId: { in: applicationIds } }, include: { sender: true }, orderBy: { createdAt: "asc" } }) : [];
    return mergeAdminConversations(sortConversationsByActivity(applications.map((application) => ({ studentId: application.studentId, applicationId: application.id, applicationCount: 1, updatedAt: application.updatedAt.toISOString(), student: { id: application.student.id, name: application.student.name, email: application.student.email, hasPhoto: Boolean(application.student.avatarStorageKey) }, advisor: application.advisor ? { id: application.advisor.id, name: application.advisor.name, email: application.advisor.email, hasPhoto: Boolean(application.advisor.avatarStorageKey) } : undefined, messages: messages.filter((message) => message.applicationId === application.id).map(mapPrismaMessage) }))).map(({ updatedAt: _updatedAt, ...conversation }) => conversation));
  }
  const data = await readLocalData();
  return mergeAdminConversations(sortConversationsByActivity(data.applications.filter((application) => application.advisorId).map((application) => {
    const student = data.users.find((user) => user.id === application.studentId);
    const advisor = data.users.find((user) => user.id === application.advisorId);
    return { studentId: application.studentId, applicationId: application.id, applicationCount: 1, updatedAt: "", student: { id: application.studentId, name: student?.name ?? "Student", email: student?.email ?? "", hasPhoto: Boolean(student?.avatarStorageKey) }, advisor: advisor ? { id: advisor.id, name: advisor.name, email: advisor.email, hasPhoto: Boolean(advisor.avatarStorageKey) } : undefined, messages: data.messages.filter((message) => message.applicationId === application.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((message) => mapLocalMessage(message, data)) };
  })).map(({ updatedAt: _updatedAt, ...conversation }) => conversation));
}

export async function sendApplicationMessage(input: { senderId: string; role: LocalRole; applicationId?: string; body: string }): Promise<PortalMessage | null> {
  if (process.env.NODE_ENV === "production") {
    const application = input.role === "student"
      ? await prisma.application.findFirst({ where: { studentId: input.senderId, advisorId: { not: null }, ...(input.applicationId ? { id: input.applicationId } : {}) }, orderBy: { updatedAt: "desc" } })
      : input.role === "it_admin"
        ? await prisma.application.findFirst({ where: { id: input.applicationId, advisorId: { not: null } } })
      : input.applicationId ? await prisma.application.findFirst({ where: { id: input.applicationId, advisorId: input.senderId } }) : null;
    if (!application || !application.advisorId) return null;
    const recipientId = input.role === "student" ? application.advisorId : application.studentId;
    const message = await prisma.message.create({ data: { applicationId: application.id, senderId: input.senderId, recipientId, body: input.body }, include: { sender: true } });
    await prisma.notification.create({ data: { userId: recipientId, title: "New portal message", message: input.role === "student" ? "A student sent you a new message." : "Your advisor sent you a new message.", relatedType: "Message", relatedId: message.id } });
    await prisma.auditLog.create({ data: { actorId: input.senderId, action: "MESSAGE_SENT", entity: "Message", entityId: message.id } });
    return { id: message.id, applicationId: message.applicationId, senderId: message.senderId, senderName: message.sender.name, senderRole: message.sender.role === "STUDENT" ? "student" : "advisor_admin", recipientId: message.recipientId, body: message.body, read: false, createdAt: message.createdAt.toISOString() };
  }
  const data = await readLocalData();
  const studentApplications = data.applications.filter((item) => item.studentId === input.senderId && item.advisorId);
  const application = input.role === "student"
    ? (input.applicationId ? studentApplications.find((item) => item.id === input.applicationId) : undefined) ?? studentApplications[studentApplications.length - 1]
    : input.role === "it_admin"
      ? input.applicationId ? data.applications.find((item) => item.id === input.applicationId && item.advisorId) : undefined
    : input.applicationId ? data.applications.find((item) => item.id === input.applicationId && item.advisorId === input.senderId) : undefined;
  if (!application) return null;
  const recipientId = input.role === "student" ? application.advisorId : application.studentId;
  const message = { id: `message-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, applicationId: application.id, senderId: input.senderId, recipientId, body: input.body, read: false, createdAt: new Date().toISOString() };
  data.messages.push(message);
  data.notifications.push({ id: `notification-${Date.now()}`, userId: recipientId, title: "New portal message", message: input.role === "student" ? "A student sent you a new message." : "Your advisor sent you a new message.", read: false, relatedType: "Message", relatedId: message.id });
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: input.senderId, action: "MESSAGE_SENT", entity: "Message", entityId: message.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return mapLocalMessage(message, data);
}

export async function markMessageRead(messageId: string, userId: string) {
  if (process.env.NODE_ENV === "production") {
    const message = await prisma.message.findFirst({ where: { id: messageId, recipientId: userId }, include: { sender: true } });
    if (!message) return null;
    const updated = await prisma.$transaction(async (tx) => {
      const updatedMessage = await tx.message.update({ where: { id: message.id }, data: { readAt: new Date() } });
      await tx.notification.updateMany({ where: { userId, relatedType: "Message", relatedId: message.id, readAt: null }, data: { readAt: new Date() } });
      return updatedMessage;
    });
    return { id: updated.id, applicationId: updated.applicationId, senderId: updated.senderId, senderName: message.sender.name, senderRole: message.sender.role === "STUDENT" ? "student" as const : "advisor_admin" as const, recipientId: updated.recipientId, body: updated.body, read: true, createdAt: updated.createdAt.toISOString() };
  }
  const data = await readLocalData();
  const message = data.messages.find((item) => item.id === messageId && item.recipientId === userId);
  if (!message) return null;
  message.read = true;
  data.notifications.filter((notification) => notification.userId === userId && notification.relatedType === "Message" && notification.relatedId === message.id).forEach((notification) => { notification.read = true; });
  await saveLocalData(data);
  return mapLocalMessage(message, data);
}

export async function markNotificationRead(userId: string, notificationId: string) {
  if (process.env.NODE_ENV === "production") {
    const notification = await prisma.notification.findFirst({ where: { id: notificationId, userId } });
    if (!notification) return null;
    await prisma.$transaction(async (tx) => {
      await tx.notification.update({ where: { id: notificationId }, data: { readAt: new Date() } });
      if (notification.relatedType === "Message" && notification.relatedId) {
        await tx.message.updateMany({ where: { id: notification.relatedId, recipientId: userId, readAt: null }, data: { readAt: new Date() } });
      }
    });
    return { id: notification.id, userId: notification.userId, title: notification.title, message: notification.message, read: true };
  }
  const data = await readLocalData();
  const notification = data.notifications.find((item) => item.id === notificationId && item.userId === userId);
  if (!notification) return null;
  notification.read = true;
  if (notification.relatedType === "Message" && notification.relatedId) {
    const message = data.messages.find((item) => item.id === notification.relatedId && item.recipientId === userId);
    if (message) message.read = true;
  }
  await saveLocalData(data);
  return notification;
}

/** Calls of the last `days` days whose time has passed, newest first: the app shows the ones nobody marked as held as missed. */
export async function getAdvisorPastAppointments(advisorId: string, days = 30) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  if (process.env.NODE_ENV === "production") {
    const items = await prisma.appointment.findMany({ where: { advisorId, status: { in: ["BOOKED", "COMPLETED"] }, endsAt: { lte: new Date(), gte: since } }, orderBy: { startsAt: "desc" }, take: 50 });
    return items.map((item) => ({ id: item.id, applicationId: item.applicationId, studentId: item.studentId, advisorId: item.advisorId, startsAt: item.startsAt.toISOString(), endsAt: item.endsAt.toISOString(), status: item.status, meetingUrl: item.meetingUrl ?? undefined }));
  }
  const data = await readLocalData();
  return data.appointments.filter((item) => item.advisorId === advisorId && item.status !== "CANCELLED" && new Date(item.endsAt) <= new Date() && new Date(item.endsAt) >= since).sort((a, b) => b.startsAt.localeCompare(a.startsAt)).slice(0, 50);
}

export type ArchiveActor = { userId: string; role: "student" | "advisor_admin" };
export type ArchiveDetails = { reason?: string; note?: string };

/**
 * Archives (or restores) an application the student owns or the advisor manages. Archived applications leave the
 * active lists but keep their history. The reason and note are kept on the application while it is archived and in
 * the audit log for good; restoring clears them from the application.
 */
export async function setApplicationArchived(applicationId: string, actor: ArchiveActor, archived: boolean, details: ArchiveDetails = {}): Promise<{ archivedAt: string | null; archiveReason: string | null; archiveNote: string | null } | { error: "NOT_FOUND" }> {
  const owns = (application: { studentId: string; advisorId: string | null }) => actor.role === "student" ? application.studentId === actor.userId : application.advisorId === actor.userId;
  const action = archived ? "APPLICATION_ARCHIVED" : "APPLICATION_RESTORED";
  const archivedAt = archived ? new Date() : null;
  const archiveReason = archived ? details.reason ?? null : null;
  const archiveNote = archived ? details.note ?? null : null;
  const metadata = archived && (archiveReason || archiveNote) ? JSON.stringify({ reason: archiveReason ?? undefined, note: archiveNote ?? undefined }) : undefined;
  const result = { archivedAt: archivedAt?.toISOString() ?? null, archiveReason, archiveNote };
  if (process.env.NODE_ENV === "production") {
    const application = await prisma.application.findUnique({ where: { id: applicationId }, select: { id: true, title: true, studentId: true, advisorId: true } });
    if (!application || !owns(application)) return { error: "NOT_FOUND" };
    const otherId = actor.role === "student" ? application.advisorId : application.studentId;
    await prisma.$transaction(async (tx) => {
      await tx.application.update({ where: { id: applicationId }, data: { archivedAt, archiveReason, archiveNote } });
      await tx.auditLog.create({ data: { actorId: actor.userId, action, entity: "Application", entityId: applicationId, metadata } });
      if (otherId) await tx.notification.create({ data: { userId: otherId, title: archived ? "Application archived" : "Application restored", message: archived ? `${application.title} was archived.` : `${application.title} is active again.`, relatedType: "Application", relatedId: applicationId } });
    });
    return result;
  }
  const data = await readLocalData();
  const application = data.applications.find((item) => item.id === applicationId);
  if (!application || !owns(application)) return { error: "NOT_FOUND" };
  if (archivedAt) application.archivedAt = archivedAt.toISOString();
  else delete application.archivedAt;
  if (archiveReason) application.archiveReason = archiveReason;
  else delete application.archiveReason;
  if (archiveNote) application.archiveNote = archiveNote;
  else delete application.archiveNote;
  const otherId = actor.role === "student" ? application.advisorId : application.studentId;
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: actor.userId, action, entity: "Application", entityId: applicationId, createdAt: new Date().toISOString(), ...(metadata ? { metadata } : {}) });
  if (otherId) data.notifications.push({ id: `notification-${randomUUID()}`, userId: otherId, title: archived ? "Application archived" : "Application restored", message: archived ? `${getApplicationTitle(application)} was archived.` : `${getApplicationTitle(application)} is active again.`, read: false, relatedType: "Application", relatedId: applicationId });
  await saveLocalData(data);
  return result;
}

/** The advisor marks a past call as held, so it no longer shows as missed. */
export async function markAppointmentHeld(appointmentId: string, advisorId: string): Promise<{ id: string; status: "COMPLETED" } | { error: "NOT_FOUND" | "NOT_STARTED" }> {
  if (process.env.NODE_ENV === "production") {
    const appointment = await prisma.appointment.findFirst({ where: { id: appointmentId, advisorId, status: { in: ["BOOKED", "COMPLETED"] } } });
    if (!appointment) return { error: "NOT_FOUND" };
    if (appointment.startsAt.getTime() > Date.now()) return { error: "NOT_STARTED" };
    await prisma.appointment.update({ where: { id: appointment.id }, data: { status: "COMPLETED" } });
    await prisma.auditLog.create({ data: { actorId: advisorId, action: "APPOINTMENT_COMPLETED", entity: "Appointment", entityId: appointment.id } });
    return { id: appointment.id, status: "COMPLETED" };
  }
  const data = await readLocalData();
  const appointment = data.appointments.find((item) => item.id === appointmentId && item.advisorId === advisorId && item.status !== "CANCELLED");
  if (!appointment) return { error: "NOT_FOUND" };
  if (new Date(appointment.startsAt).getTime() > Date.now()) return { error: "NOT_STARTED" };
  appointment.status = "COMPLETED";
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: advisorId, action: "APPOINTMENT_COMPLETED", entity: "Appointment", entityId: appointment.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { id: appointment.id, status: "COMPLETED" };
}

export const MAX_PHASE_PRICE_CENTS = 10_000_000;
export type SharePhasePriceError = { error: "NOT_FOUND" | "INVALID_PRICE" | "COMPLETED" | "HAS_PAYMENT" };

function formatNotificationEuro(cents: number) {
  return new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(cents / 100);
}

/**
 * The advisor confirms a phase for one student and shares its price (optionally different from the
 * standard price). From then on the student sees the price, can pay it and is notified (in the portal,
 * by email in their language and on their phone). Sharing again changes the price while nothing is paid.
 */
export async function sharePhasePrice(phaseId: string, advisorId: string, priceCents: number): Promise<{ phase: ReturnType<typeof serializePhase> & { priceShared: true }; previousPriceCents: number } | SharePhasePriceError> {
  if (!Number.isInteger(priceCents) || priceCents <= 0 || priceCents > MAX_PHASE_PRICE_CENTS) return { error: "INVALID_PRICE" };
  if (process.env.NODE_ENV === "production") {
    const phase = await prisma.applicationPhase.findUnique({ where: { id: phaseId }, include: { application: true, payments: { select: { phaseId: true, status: true } } } });
    if (!phase || phase.application.advisorId !== advisorId) return { error: "NOT_FOUND" };
    if (phase.status === "COMPLETED") return { error: "COMPLETED" };
    if (phase.payments.some((payment) => SHARING_PAYMENT_STATUSES.includes(payment.status))) return { error: "HAS_PAYMENT" };
    const name = phase.name;
    const changed = Boolean(phase.priceSharedAt);
    try {
      const updated = await prisma.$transaction(async (tx) => {
        const live = await tx.payment.count({ where: { phaseId, status: { in: ["REQUIRES_PAYMENT", "PROCESSING", "PAID"] } } });
        if (live) return null;
        const result = await tx.applicationPhase.update({ where: { id: phaseId }, data: { priceCents, priceSharedAt: new Date() } });
        await tx.notification.create({ data: { userId: phase.application.studentId, title: changed ? "Phase price updated" : "Phase price shared", message: `Your advisor shared the price for ${name}: ${formatNotificationEuro(priceCents)}.`, relatedType: "Payment", relatedId: phase.applicationId } });
        await tx.auditLog.create({ data: { actorId: advisorId, action: "PHASE_PRICE_SHARED", entity: "ApplicationPhase", entityId: phaseId, metadata: JSON.stringify({ applicationId: phase.applicationId, order: phase.order, previousPriceCents: phase.priceCents, priceCents, reshared: changed }) } });
        return result;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      if (!updated) return { error: "HAS_PAYMENT" };
      return { phase: { ...serializePhase({ ...updated, name }), priceShared: true }, previousPriceCents: phase.priceCents };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "HAS_PAYMENT" };
      throw error;
    }
  }
  const data = await readLocalData();
  const phase = data.phases.find((item) => item.id === phaseId);
  const application = data.applications.find((item) => item.id === phase?.applicationId && item.advisorId === advisorId);
  if (!phase || !application) return { error: "NOT_FOUND" };
  if (phase.status === "COMPLETED") return { error: "COMPLETED" };
  if (data.payments.some((payment) => payment.phaseId === phase.id && SHARING_PAYMENT_STATUSES.includes(payment.status))) return { error: "HAS_PAYMENT" };
  const previousPriceCents = phase.priceCents;
  const changed = Boolean(phase.priceSharedAt);
  phase.priceCents = priceCents;
  phase.priceSharedAt = new Date().toISOString();
  data.notifications.push({ id: `notification-${randomUUID()}`, userId: application.studentId, title: changed ? "Phase price updated" : "Phase price shared", message: `Your advisor shared the price for ${phase.name}: ${formatNotificationEuro(priceCents)}.`, read: false, relatedType: "Payment", relatedId: application.id });
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: advisorId, action: "PHASE_PRICE_SHARED", entity: "ApplicationPhase", entityId: phase.id, metadata: JSON.stringify({ applicationId: application.id, order: phase.order, previousPriceCents, priceCents, reshared: changed }), createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { phase: { ...serializePhase(phase), priceShared: true }, previousPriceCents };
}

export type AdvisorStudentPhase = ReturnType<typeof serializePhase> & { priceShared: boolean; paymentStatuses: string[] };

/** Replaces one student's own phase list (names, order, prices). Rules live in lib/student-phases.ts. */
export async function updateStudentPhases(applicationId: string, advisorId: string, edits: StudentPhaseEdit[]): Promise<{ phases: AdvisorStudentPhase[] } | { error: StudentPhaseEditError | "NOT_FOUND" | "CONFLICT" }> {
  if (process.env.NODE_ENV === "production") {
    try {
      return await prisma.$transaction(async (tx) => {
        const application = await tx.application.findFirst({ where: { id: applicationId, advisorId }, include: { phases: { include: { payments: { select: { phaseId: true, status: true } } } } } });
        if (!application) return { error: "NOT_FOUND" as const };
        const existing = application.phases.map((phase) => ({ id: phase.id, name: phase.name, order: phase.order, status: phase.status, priceCents: phase.priceCents, priceShared: isPhasePriceShared(phase, phase.payments), paymentStatuses: phase.payments.map((payment) => payment.status) }));
        const plan = planStudentPhases(existing, edits);
        if ("error" in plan) return plan;
        if (plan.changed) {
          if (plan.remove.length) await tx.applicationPhase.deleteMany({ where: { id: { in: plan.remove }, applicationId } });
          // Move kept rows out of the way first: (applicationId, order) is unique.
          for (const [index, phase] of plan.keep.entries()) await tx.applicationPhase.update({ where: { id: phase.id }, data: { order: -(index + 1) } });
          for (const phase of plan.keep) await tx.applicationPhase.update({ where: { id: phase.id }, data: { order: phase.order, name: phase.name, priceCents: phase.priceCents, status: phase.status } });
          if (plan.create.length) await tx.applicationPhase.createMany({ data: plan.create.map((phase) => ({ applicationId, ...phase })) });
          await tx.application.update({ where: { id: applicationId }, data: { updatedAt: new Date() } });
          await tx.auditLog.create({ data: { actorId: advisorId, action: "STUDENT_PHASES_UPDATED", entity: "Application", entityId: applicationId, metadata: JSON.stringify({ before: existing.map(({ id, name, order, priceCents }) => ({ id, name, order, priceCents })), after: [...plan.keep, ...plan.create].sort((a, b) => a.order - b.order).map(({ name, order, priceCents }) => ({ name, order, priceCents })) }) } });
        }
        const phases = await tx.applicationPhase.findMany({ where: { applicationId }, include: { payments: { select: { phaseId: true, status: true } } }, orderBy: { order: "asc" } });
        return { phases: phases.map((phase) => ({ ...serializePhase(phase), priceShared: isPhasePriceShared(phase, phase.payments), paymentStatuses: phase.payments.map((payment) => payment.status) })) };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2034" || error.code === "P2002" || error.code === "P2003")) return { error: "CONFLICT" };
      throw error;
    }
  }
  const data = await readLocalData();
  const application = data.applications.find((item) => item.id === applicationId && item.advisorId === advisorId);
  if (!application) return { error: "NOT_FOUND" };
  const paymentsFor = (phaseId: string) => data.payments.filter((payment) => payment.phaseId === phaseId).map((payment) => payment.status);
  const existing = data.phases.filter((phase) => phase.applicationId === applicationId).map((phase) => ({ id: phase.id, name: phase.name, order: phase.order, status: phase.status, priceCents: phase.priceCents, priceShared: isPhasePriceShared(phase, data.payments), paymentStatuses: paymentsFor(phase.id) }));
  const plan = planStudentPhases(existing, edits);
  if ("error" in plan) return plan;
  if (plan.changed) {
    const removed = new Set(plan.remove);
    data.phases = data.phases.filter((phase) => !removed.has(phase.id));
    for (const kept of plan.keep) Object.assign(data.phases.find((phase) => phase.id === kept.id)!, { order: kept.order, name: kept.name, priceCents: kept.priceCents, status: kept.status });
    for (const created of plan.create) data.phases.push({ id: `phase-${randomUUID()}`, applicationId, ...created });
    data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: advisorId, action: "STUDENT_PHASES_UPDATED", entity: "Application", entityId: applicationId, createdAt: new Date().toISOString() });
    await saveLocalData(data);
  }
  return { phases: data.phases.filter((phase) => phase.applicationId === applicationId).sort((a, b) => a.order - b.order).map((phase) => ({ ...serializePhase(phase), priceShared: isPhasePriceShared(phase, data.payments), paymentStatuses: paymentsFor(phase.id) })) };
}
