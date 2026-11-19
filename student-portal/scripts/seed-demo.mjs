import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";

if (process.env.SEED_DEMO_DATA !== "true") {
  console.error("Refusing to seed demo data. Set SEED_DEMO_DATA=true explicitly.");
  process.exit(1);
}

const databaseUrl = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;
const prisma = new PrismaClient(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : undefined);

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

async function main() {
  const student = await prisma.user.upsert({
    where: { email: "student@studio-italia.local" },
    update: { name: "Amina Mohammed", role: "STUDENT", passwordHash: hashPassword("student123") },
    create: {
      name: "Amina Mohammed",
      email: "student@studio-italia.local",
      passwordHash: hashPassword("student123"),
      role: "STUDENT",
    },
  });

  const advisor = await prisma.user.upsert({
    where: { email: "advisor@studio-italia.local" },
    update: { name: "Giulia Conti", role: "ADVISOR_ADMIN", passwordHash: hashPassword("advisor123") },
    create: {
      name: "Giulia Conti",
      email: "advisor@studio-italia.local",
      passwordHash: hashPassword("advisor123"),
      role: "ADVISOR_ADMIN",
    },
  });

  const application = await prisma.application.upsert({
    where: { id: "demo-application-001" },
    update: { studentId: student.id, advisorId: advisor.id, status: "IN_PROGRESS", destination: "Italy", country: "Italy", university: "Università degli Studi di Bologna", applicationDate: new Date("2026-11-17T00:00:00.000Z"), studyType: "MASTER" },
    create: {
      id: "demo-application-001",
      studentId: student.id,
      advisorId: advisor.id,
      status: "IN_PROGRESS",
      country: "Italy",
      university: "Università degli Studi di Bologna",
      applicationDate: new Date("2026-11-17T00:00:00.000Z"),
      studyType: "MASTER",
      destination: "Italy",
    },
  });

  const phases = [
    [1, "Profile and eligibility", "COMPLETED", 0],
    [2, "University selection", "COMPLETED", 0],
    [3, "Document preparation", "COMPLETED", 49000],
    [4, "Visa application", "CURRENT", 49000],
  ];

  for (const [order, name, status, priceCents] of phases) {
    await prisma.applicationPhase.upsert({
      where: { applicationId_order: { applicationId: application.id, order } },
      update: { name, status, priceCents },
      create: { applicationId: application.id, order, name, status, priceCents },
    });
  }

  const documents = [
    { id: "demo-document-passport", name: "Passport.pdf", status: "APPROVED", advisorNote: "Demo document approved." },
  ];
  await prisma.document.deleteMany({ where: { id: "demo-document-proof-of-funds" } });
  for (const document of documents) {
    await prisma.document.upsert({
      where: { id: document.id },
      update: { applicationId: application.id, uploadedById: student.id, name: document.name, status: document.status, advisorNote: document.advisorNote, reviewedById: document.status === "APPROVED" ? advisor.id : null, reviewedAt: document.status === "APPROVED" ? new Date() : null, storageKey: "", mimeType: "application/pdf", sizeBytes: 0 },
      create: { id: document.id, applicationId: application.id, uploadedById: student.id, name: document.name, status: document.status, advisorNote: document.advisorNote, reviewedById: document.status === "APPROVED" ? advisor.id : null, reviewedAt: document.status === "APPROVED" ? new Date() : null, storageKey: "", mimeType: "application/pdf", sizeBytes: 0 },
    });
  }

  const phaseThree = await prisma.applicationPhase.findUnique({ where: { applicationId_order: { applicationId: application.id, order: 3 } } });
  if (!phaseThree) throw new Error("Demo phase 3 was not created");
  await prisma.payment.upsert({
    where: { id: "demo-payment-phase-3" },
    update: { applicationId: application.id, phaseId: phaseThree.id, amountCents: 49000, currency: "EUR", status: "PAID", paidAt: new Date() },
    create: { id: "demo-payment-phase-3", applicationId: application.id, phaseId: phaseThree.id, amountCents: 49000, currency: "EUR", status: "PAID", paidAt: new Date() },
  });

  await prisma.message.upsert({
    where: { id: "demo-message-001" },
    update: { applicationId: application.id, senderId: advisor.id, recipientId: student.id, body: "Welcome, Amina. I am here if you have questions about the visa application phase." },
    create: { id: "demo-message-001", applicationId: application.id, senderId: advisor.id, recipientId: student.id, body: "Welcome, Amina. I am here if you have questions about the visa application phase." },
  });

  await prisma.notification.upsert({
    where: { id: "demo-notification-message-001" },
    update: { userId: student.id, title: "New portal message", message: "Your advisor sent you a new message.", relatedType: "Message", relatedId: "demo-message-001", readAt: null },
    create: { id: "demo-notification-message-001", userId: student.id, title: "New portal message", message: "Your advisor sent you a new message.", relatedType: "Message", relatedId: "demo-message-001" },
  });

  const appointmentStart = new Date();
  appointmentStart.setDate(appointmentStart.getDate() + 1);
  while (appointmentStart.getDay() === 0 || appointmentStart.getDay() === 6) appointmentStart.setDate(appointmentStart.getDate() + 1);
  appointmentStart.setHours(10, 30, 0, 0);
  await prisma.appointment.upsert({
    where: { id: "demo-appointment-001" },
    update: { applicationId: application.id, studentId: student.id, advisorId: advisor.id, startsAt: appointmentStart, endsAt: new Date(appointmentStart.getTime() + 30 * 60 * 1000), status: "BOOKED" },
    create: { id: "demo-appointment-001", applicationId: application.id, studentId: student.id, advisorId: advisor.id, startsAt: appointmentStart, endsAt: new Date(appointmentStart.getTime() + 30 * 60 * 1000), status: "BOOKED" },
  });

  const existingNotification = await prisma.notification.findFirst({ where: { userId: student.id, title: "Demo account ready" } });
  if (!existingNotification) {
    await prisma.notification.create({
      data: {
        userId: student.id,
        title: "Demo account ready",
        message: "This is a temporary test environment. Replace demo accounts before launch.",
      },
    });
  }

  console.log(`Seeded demo student ${student.email} and advisor ${advisor.email}.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
