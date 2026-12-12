import { prisma } from "./prisma";
import { readLocalData } from "./local-repository";
import { STANDARD_APPLICATION_PHASES } from "./application-phases";

// A flat, source-agnostic copy of the records the overview dashboards count.
// Dates are ISO strings; a date the local JSON store doesn't keep is left out,
// and the dashboards then hide the number that needs it.
export type DashboardSnapshot = {
  students: Array<{ id: string; name: string; createdAt?: string; assignedAdvisorId?: string }>;
  advisors: Array<{ id: string; name: string }>;
  applications: Array<{ id: string; studentId: string; advisorId?: string; status: string; university?: string }>;
  phases: Array<{ applicationId: string; name: string; order: number; status: string; dueAt?: string }>;
  documents: Array<{ applicationId: string; status: string; createdAt?: string }>;
  payments: Array<{ applicationId: string; amountCents: number; status: string; paidAt?: string }>;
  unreadMessages: Array<{ recipientId: string; senderId: string }>;
  appointments: Array<{ id: string; applicationId: string; studentId: string; advisorId: string; startsAt: string; status: string }>;
  auditLogs: Array<{ id: string; actorId: string; actorName: string; action: string; createdAt: string }>;
};

const TIME_ZONE = "Europe/Rome";
const DAY_MS = 24 * 60 * 60 * 1000;
const monthKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit" }).format(date);
const monthLabel = (key: string, locale = "en-GB") => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${key}-15T12:00:00Z`));
const monthName = (key: string, locale = "en-GB") => new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(`${key}-15T12:00:00Z`));

/** The last `count` month keys (YYYY-MM, Rome time), oldest first, ending with the current month. */
export function lastMonths(now: Date, count: number, locale = "en-GB") {
  const [year, month] = monthKey(now).split("-").map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (count - 1 - index), 15));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    return { key, label: monthLabel(key, locale), name: monthName(key, locale) };
  });
}

const inMonth = (iso: string | undefined, key: string) => Boolean(iso) && monthKey(new Date(iso as string)) === key;
const daysSince = (iso: string, now: Date) => Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY_MS));
const OPEN_PAYMENT = new Set(["REQUIRES_PAYMENT", "PROCESSING"]);
const ACTIVE_APPLICATION = new Set(["DRAFT", "IN_PROGRESS"]);
export const APPLICATION_STATUSES = ["IN_PROGRESS", "DRAFT", "COMPLETED", "PAUSED"] as const;
export const DOCUMENT_STATUSES = ["APPROVED", "REQUIRED", "PENDING_REVIEW", "REJECTED"] as const;

function phaseCounts(snapshot: DashboardSnapshot, applicationIds: Set<string>) {
  // Students have their own phases, so group them by the name of the phase they are in now.
  // The standard phases always appear (even at 0) so the chart keeps a familiar shape.
  const counts: Array<{ order: number; name: string; count: number }> = STANDARD_APPLICATION_PHASES.map((phase) => ({ order: phase.order, name: phase.name, count: 0 }));
  const active = snapshot.applications.filter((application) => applicationIds.has(application.id) && ACTIVE_APPLICATION.has(application.status));
  for (const application of active) {
    const phases = snapshot.phases.filter((phase) => phase.applicationId === application.id);
    const current = phases.filter((phase) => phase.status === "CURRENT").sort((a, b) => b.order - a.order)[0] ?? phases.sort((a, b) => a.order - b.order)[0];
    if (!current) continue;
    const key = current.name.trim().toLowerCase();
    const bucket = counts.find((item) => item.name.trim().toLowerCase() === key);
    if (bucket) { bucket.count += 1; bucket.order = Math.min(bucket.order, current.order); }
    else counts.push({ order: current.order, name: current.name, count: 1 });
  }
  return counts.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

function moneyByMonth(payments: DashboardSnapshot["payments"], months: ReturnType<typeof lastMonths>) {
  const paid = payments.filter((payment) => payment.status === "PAID" && payment.paidAt);
  return months.map((month) => ({ ...month, value: paid.filter((payment) => inMonth(payment.paidAt, month.key)).reduce((sum, payment) => sum + payment.amountCents, 0) }));
}

function oldestDays(documents: DashboardSnapshot["documents"], now: Date) {
  const dates = documents.map((document) => document.createdAt).filter((value): value is string => Boolean(value)).sort();
  return dates.length ? daysSince(dates[0], now) : undefined;
}

function countBy<T extends string>(keys: readonly T[], values: string[]) {
  return keys.map((key) => ({ key, count: values.filter((value) => value === key).length }));
}

/** `locale` is the Intl locale used for month names. */
export function computeAdvisorStats(snapshot: DashboardSnapshot, advisorId: string, now = new Date(), locale = "en-GB") {
  const months = lastMonths(now, 6, locale);
  const thisMonth = months[months.length - 1];
  const lastMonth = months[months.length - 2];
  const applications = snapshot.applications.filter((application) => application.advisorId === advisorId);
  const applicationIds = new Set(applications.map((application) => application.id));
  const studentIds = new Set([...applications.map((application) => application.studentId), ...snapshot.students.filter((student) => student.assignedAdvisorId === advisorId).map((student) => student.id)]);
  const students = snapshot.students.filter((student) => studentIds.has(student.id));
  const documents = snapshot.documents.filter((document) => applicationIds.has(document.applicationId));
  const payments = snapshot.payments.filter((payment) => applicationIds.has(payment.applicationId));
  const pending = documents.filter((document) => document.status === "PENDING_REVIEW");
  const unread = snapshot.unreadMessages.filter((message) => message.recipientId === advisorId);
  const revenue = moneyByMonth(payments, months);
  const openPayments = payments.filter((payment) => OPEN_PAYMENT.has(payment.status));
  const weekEnd = now.getTime() + 7 * DAY_MS;
  const studentName = (id: string) => snapshot.students.find((student) => student.id === id)?.name ?? "Student";
  const applicationStudent = (id: string) => studentName(snapshot.applications.find((application) => application.id === id)?.studentId ?? "");
  const calls = snapshot.appointments
    .filter((appointment) => appointment.advisorId === advisorId && appointment.status === "BOOKED" && new Date(appointment.startsAt).getTime() >= now.getTime() && new Date(appointment.startsAt).getTime() <= weekEnd)
    .map((appointment) => ({ kind: "call" as const, key: `call-${appointment.id}`, at: appointment.startsAt, title: `Call with ${studentName(appointment.studentId)}`, detail: "30 min", studentName: studentName(appointment.studentId), phaseName: "" }));
  const deadlines = snapshot.phases
    .filter((phase) => applicationIds.has(phase.applicationId) && phase.status === "CURRENT" && phase.dueAt && new Date(phase.dueAt).getTime() <= weekEnd && new Date(phase.dueAt).getTime() >= now.getTime() - DAY_MS)
    .map((phase) => ({ kind: "deadline" as const, key: `due-${phase.applicationId}-${phase.order}`, at: phase.dueAt as string, title: `${phase.name} due`, detail: applicationStudent(phase.applicationId), studentName: applicationStudent(phase.applicationId), phaseName: phase.name }));
  const universities = new Map<string, number>();
  for (const application of applications) if (application.university) universities.set(application.university, (universities.get(application.university) ?? 0) + 1);
  const studentsWithApplication = new Set(applications.map((application) => application.studentId));

  return {
    students: {
      total: studentsWithApplication.size,
      newThisMonth: students.some((student) => student.createdAt) ? students.filter((student) => inMonth(student.createdAt, thisMonth.key)).length : undefined,
      withoutApplication: students.filter((student) => !studentsWithApplication.has(student.id)).length,
    },
    documentsToReview: { count: pending.length, oldestDays: oldestDays(pending, now) },
    collected: { thisMonth: revenue[revenue.length - 1].value, lastMonth: revenue[revenue.length - 2].value, monthName: thisMonth.name, lastMonthName: lastMonth.name },
    unread: { count: unread.length, senders: new Set(unread.map((message) => message.senderId)).size },
    nextSevenDays: [...calls, ...deadlines].sort((a, b) => a.at.localeCompare(b.at)),
    phases: phaseCounts(snapshot, applicationIds),
    completed: applications.filter((application) => application.status === "COMPLETED").length,
    paused: applications.filter((application) => application.status === "PAUSED").length,
    revenue: { months: revenue, total: revenue.reduce((sum, month) => sum + month.value, 0), toCollect: openPayments.reduce((sum, payment) => sum + payment.amountCents, 0), toCollectCount: openPayments.length },
    applications: { total: applications.length, byStatus: countBy(APPLICATION_STATUSES, applications.map((application) => application.status)) },
    topUniversities: [...universities.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4).map(([name, count]) => ({ name, count })),
    documents: { total: documents.length, byStatus: countBy(DOCUMENT_STATUSES, documents.map((document) => document.status)) },
  };
}

export type AdvisorDashboardStats = ReturnType<typeof computeAdvisorStats>;

export function computePlatformStats(snapshot: DashboardSnapshot, now = new Date(), locale = "en-GB") {
  const months = lastMonths(now, 6, locale);
  const thisMonth = months[months.length - 1];
  const revenue = moneyByMonth(snapshot.payments, months);
  const pending = snapshot.documents.filter((document) => document.status === "PENDING_REVIEW");
  const knowsSignups = snapshot.students.some((student) => student.createdAt);
  const allApplicationIds = new Set(snapshot.applications.map((application) => application.id));
  const workload = snapshot.advisors.map((advisor) => {
    const applications = snapshot.applications.filter((application) => application.advisorId === advisor.id);
    const ids = new Set(applications.map((application) => application.id));
    const students = new Set([...applications.map((application) => application.studentId), ...snapshot.students.filter((student) => student.assignedAdvisorId === advisor.id).map((student) => student.id)]);
    return {
      id: advisor.id,
      name: advisor.name,
      students: students.size,
      toReview: pending.filter((document) => ids.has(document.applicationId)).length,
      unread: snapshot.unreadMessages.filter((message) => message.recipientId === advisor.id).length,
      collectedThisMonth: snapshot.payments.filter((payment) => ids.has(payment.applicationId) && payment.status === "PAID" && inMonth(payment.paidAt, thisMonth.key)).reduce((sum, payment) => sum + payment.amountCents, 0),
    };
  }).sort((a, b) => b.students - a.students || a.name.localeCompare(b.name));

  return {
    students: { total: snapshot.students.length, newThisMonth: knowsSignups ? snapshot.students.filter((student) => inMonth(student.createdAt, thisMonth.key)).length : undefined },
    advisors: { total: snapshot.advisors.length, averageStudents: snapshot.advisors.length ? Math.round(snapshot.students.length / snapshot.advisors.length) : 0 },
    applications: { active: snapshot.applications.filter((application) => application.status === "IN_PROGRESS").length, completed: snapshot.applications.filter((application) => application.status === "COMPLETED").length },
    collected: { thisMonth: revenue[revenue.length - 1].value, lastMonth: revenue[revenue.length - 2].value, monthName: thisMonth.name, lastMonthName: months[months.length - 2].name },
    revenueMonths: revenue,
    documentsToReview: { count: pending.length, oldestDays: oldestDays(pending, now) },
    signups: knowsSignups ? months.map((month) => ({ ...month, value: snapshot.students.filter((student) => inMonth(student.createdAt, month.key)).length })) : undefined,
    phases: phaseCounts(snapshot, allApplicationIds),
    completed: snapshot.applications.filter((application) => application.status === "COMPLETED").length,
    workload,
    recentChanges: snapshot.auditLogs.slice(0, 5),
  };
}

export type PlatformDashboardStats = ReturnType<typeof computePlatformStats>;

const iso = (date: Date | null | undefined) => date?.toISOString();

/** Loads the records for one advisor's dashboard (advisorId) or the whole portal (no advisorId). */
export async function loadDashboardSnapshot(advisorId?: string): Promise<DashboardSnapshot> {
  if (process.env.NODE_ENV === "production") {
    const applicationWhere = advisorId ? { advisorId } : {};
    const [students, advisors, applications, unreadMessages, appointments, auditLogs] = await Promise.all([
      prisma.user.findMany({ where: { role: "STUDENT", ...(advisorId ? { OR: [{ assignedAdvisorId: advisorId }, { applications: { some: { advisorId } } }] } : {}) }, select: { id: true, name: true, createdAt: true, assignedAdvisorId: true } }),
      prisma.user.findMany({ where: { role: "ADVISOR_ADMIN", ...(advisorId ? { id: advisorId } : {}) }, select: { id: true, name: true } }),
      prisma.application.findMany({ where: applicationWhere, select: { id: true, studentId: true, advisorId: true, status: true, university: true, phases: { select: { name: true, order: true, status: true, dueAt: true } }, documents: { select: { status: true, createdAt: true } }, payments: { select: { amountCents: true, status: true, paidAt: true } } } }),
      prisma.message.findMany({ where: { readAt: null, recipient: { role: "ADVISOR_ADMIN" }, ...(advisorId ? { recipientId: advisorId } : {}) }, select: { recipientId: true, senderId: true } }),
      advisorId ? prisma.appointment.findMany({ where: { advisorId, status: "BOOKED", startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" }, take: 20, select: { id: true, applicationId: true, studentId: true, advisorId: true, startsAt: true, status: true } }) : Promise.resolve([]),
      advisorId ? Promise.resolve([]) : prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, actorId: true, action: true, createdAt: true, actor: { select: { name: true } } } }),
    ]);
    return {
      students: students.map((student) => ({ id: student.id, name: student.name, createdAt: iso(student.createdAt), assignedAdvisorId: student.assignedAdvisorId ?? undefined })),
      advisors,
      applications: applications.map((application) => ({ id: application.id, studentId: application.studentId, advisorId: application.advisorId ?? undefined, status: application.status, university: application.university ?? undefined })),
      phases: applications.flatMap((application) => application.phases.map((phase) => ({ applicationId: application.id, name: phase.name, order: phase.order, status: phase.status, dueAt: iso(phase.dueAt) }))),
      documents: applications.flatMap((application) => application.documents.map((document) => ({ applicationId: application.id, status: document.status, createdAt: iso(document.createdAt) }))),
      payments: applications.flatMap((application) => application.payments.map((payment) => ({ applicationId: application.id, amountCents: payment.amountCents, status: payment.status, paidAt: iso(payment.paidAt) }))),
      unreadMessages,
      appointments: appointments.map((appointment) => ({ ...appointment, startsAt: appointment.startsAt.toISOString() })),
      auditLogs: auditLogs.map((log) => ({ id: log.id, actorId: log.actorId, actorName: log.actor?.name ?? "Portal user", action: log.action, createdAt: log.createdAt.toISOString() })),
    };
  }
  const data = await readLocalData();
  const applications = data.applications.filter((application) => !advisorId || application.advisorId === advisorId);
  const applicationIds = new Set(applications.map((application) => application.id));
  const studentIds = new Set(applications.map((application) => application.studentId));
  const advisorIds = new Set(data.users.filter((user) => user.role === "advisor_admin").map((user) => user.id));
  type LocalUser = (typeof data.users)[number] & { createdAt?: string };
  return {
    students: (data.users as LocalUser[]).filter((user) => user.role === "student" && (!advisorId || studentIds.has(user.id) || user.assignedAdvisorId === advisorId)).map((user) => ({ id: user.id, name: user.name, createdAt: user.createdAt, assignedAdvisorId: user.assignedAdvisorId })),
    advisors: data.users.filter((user) => user.role === "advisor_admin" && (!advisorId || user.id === advisorId)).map((user) => ({ id: user.id, name: user.name })),
    applications: applications.map((application) => ({ id: application.id, studentId: application.studentId, advisorId: application.advisorId, status: application.status, university: application.university })),
    phases: data.phases.filter((phase) => applicationIds.has(phase.applicationId)).map((phase) => ({ applicationId: phase.applicationId, name: phase.name, order: phase.order, status: phase.status, dueAt: (phase as { dueAt?: string }).dueAt })),
    documents: data.documents.filter((document) => applicationIds.has(document.applicationId)).map((document) => ({ applicationId: document.applicationId, status: document.status, createdAt: (document as { createdAt?: string }).createdAt })),
    payments: data.payments.filter((payment) => applicationIds.has(payment.applicationId)).map((payment) => ({ applicationId: payment.applicationId, amountCents: payment.amountCents, status: payment.status, paidAt: payment.paidAt })),
    unreadMessages: data.messages.filter((message) => !message.read && advisorIds.has(message.recipientId) && (!advisorId || message.recipientId === advisorId)).map((message) => ({ recipientId: message.recipientId, senderId: message.senderId })),
    appointments: data.appointments.filter((appointment) => !advisorId || appointment.advisorId === advisorId),
    auditLogs: advisorId ? [] : data.auditLogs.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map((log) => ({ id: log.id, actorId: log.actorId, actorName: data.users.find((user) => user.id === log.actorId)?.name ?? "Portal user", action: log.action, createdAt: log.createdAt })),
  };
}
