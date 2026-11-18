import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const role = process.env.PROVISION_USER_ROLE?.trim().toUpperCase();
const email = process.env.PROVISION_USER_EMAIL?.trim().toLowerCase();
const name = process.env.PROVISION_USER_NAME?.trim();
const password = process.env.PROVISION_USER_PASSWORD;
const databaseUrl = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;

if (process.env.PROVISION_USER_CONFIRM !== `STUDIO_ITALIA:${role ?? "UNKNOWN"}`) {
  console.error("Refusing to provision a user. Set PROVISION_USER_CONFIRM=STUDIO_ITALIA:<STUDENT|ADVISOR_ADMIN> explicitly.");
  process.exit(1);
}
if (!databaseUrl) {
  console.error("Missing SUPABASE_DATABASE_URL or DATABASE_URL.");
  process.exit(1);
}
if (role !== "STUDENT" && role !== "ADVISOR_ADMIN") {
  console.error("PROVISION_USER_ROLE must be STUDENT or ADVISOR_ADMIN.");
  process.exit(1);
}
if (!name || name.length < 2 || name.length > 120) {
  console.error("PROVISION_USER_NAME must contain between 2 and 120 characters.");
  process.exit(1);
}
if (!email || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254) {
  console.error("PROVISION_USER_EMAIL must be a valid email address.");
  process.exit(1);
}
if (!password || password.length < 12 || password.length > 200) {
  console.error("PROVISION_USER_PASSWORD must contain between 12 and 200 characters.");
  process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

function hashPassword(value) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(value, salt, 64).toString("hex")}`;
}

function parsePriceCents() {
  const value = Number(process.env.PROVISION_CURRENT_PHASE_PRICE_CENTS ?? 0);
  if (!Number.isInteger(value) || value < 0 || value > 10_000_000) throw new Error("PROVISION_CURRENT_PHASE_PRICE_CENTS must be an integer between 0 and 10000000");
  return value;
}

async function createStudentApplication(studentId) {
  if (process.env.PROVISION_CREATE_APPLICATION !== "true") return null;
  const advisorEmail = process.env.PROVISION_ADVISOR_EMAIL?.trim().toLowerCase();
  if (!advisorEmail) throw new Error("Set PROVISION_ADVISOR_EMAIL when PROVISION_CREATE_APPLICATION=true");
  const advisor = await prisma.user.findUnique({ where: { email: advisorEmail }, select: { id: true, role: true } });
  if (!advisor || advisor.role !== "ADVISOR_ADMIN") throw new Error("PROVISION_ADVISOR_EMAIL must belong to an existing Advisor / Consultant — Admin");
  const existing = await prisma.application.findFirst({ where: { studentId }, select: { id: true } });
  if (existing) return existing.id;

  const currentPrice = parsePriceCents();
  const application = await prisma.application.create({
    data: {
      studentId,
      advisorId: advisor.id,
      status: "DRAFT",
      destination: "Italy",
      phases: {
        create: [
          { order: 1, name: "Profile and eligibility", status: "CURRENT", priceCents: currentPrice },
          { order: 2, name: "University selection", status: "LOCKED", priceCents: 0 },
          { order: 3, name: "Document preparation", status: "LOCKED", priceCents: 0 },
          { order: 4, name: "Visa application", status: "LOCKED", priceCents: 0 },
        ],
      },
    },
    select: { id: true },
  });
  return application.id;
}

async function main() {
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, role: true } });
  let user;
  if (existing) {
    if (process.env.PROVISION_ALLOW_UPDATE !== "true") {
      console.log(`User ${email} already exists; no changes made.`);
      return;
    }
    user = await prisma.user.update({ where: { id: existing.id }, data: { name, role, passwordHash: hashPassword(password) }, select: { id: true, email: true, role: true } });
    console.log(`Updated ${user.role} account ${user.email}.`);
  } else {
    user = await prisma.user.create({ data: { name, email, passwordHash: hashPassword(password), role }, select: { id: true, email: true, role: true } });
    console.log(`Created ${user.role} account ${user.email}.`);
  }

  if (role === "STUDENT") {
    const applicationId = await createStudentApplication(user.id);
    if (applicationId) console.log(`Application ${applicationId} is ready for the student.`);
    else console.log("No application created. Set PROVISION_CREATE_APPLICATION=true with an existing PROVISION_ADVISOR_EMAIL to create one safely.");
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
