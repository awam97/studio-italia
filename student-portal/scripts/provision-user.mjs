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

  if (role === "STUDENT") console.log("The student can submit a study application from the portal.");
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
