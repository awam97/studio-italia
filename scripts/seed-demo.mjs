import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";

if (process.env.SEED_DEMO_DATA !== "true") {
  console.error("Refusing to seed demo data. Set SEED_DEMO_DATA=true explicitly.");
  process.exit(1);
}

const prisma = new PrismaClient();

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
    update: { studentId: student.id, advisorId: advisor.id, status: "IN_PROGRESS", destination: "Italy" },
    create: {
      id: "demo-application-001",
      studentId: student.id,
      advisorId: advisor.id,
      status: "IN_PROGRESS",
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

  await prisma.notification.create({
    data: {
      userId: student.id,
      title: "Demo account ready",
      message: "This is a temporary test environment. Replace demo accounts before launch.",
    },
  });

  console.log(`Seeded demo student ${student.email} and advisor ${advisor.email}.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}

