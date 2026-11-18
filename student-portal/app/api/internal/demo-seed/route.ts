import { randomBytes, scryptSync } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";

const temporarySeedToken = "studio-italia-demo-seed-2026-11-18";

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export async function POST(request: Request) {
  if (request.headers.get("x-demo-seed-token") !== temporarySeedToken) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const student = await prisma.user.upsert({
    where: { email: "student@studio-italia.local" },
    update: { name: "Amina Mohammed", role: "STUDENT", passwordHash: hashPassword("student123") },
    create: { name: "Amina Mohammed", email: "student@studio-italia.local", passwordHash: hashPassword("student123"), role: "STUDENT" },
  });
  const advisor = await prisma.user.upsert({
    where: { email: "advisor@studio-italia.local" },
    update: { name: "Giulia Conti", role: "ADVISOR_ADMIN", passwordHash: hashPassword("advisor123") },
    create: { name: "Giulia Conti", email: "advisor@studio-italia.local", passwordHash: hashPassword("advisor123"), role: "ADVISOR_ADMIN" },
  });
  const application = await prisma.application.upsert({
    where: { id: "demo-application-001" },
    update: { studentId: student.id, advisorId: advisor.id, status: "IN_PROGRESS", destination: "Italy" },
    create: { id: "demo-application-001", studentId: student.id, advisorId: advisor.id, status: "IN_PROGRESS", destination: "Italy" },
  });
  const phases = [
    [1, "Profile and eligibility", "COMPLETED", 0],
    [2, "University selection", "COMPLETED", 0],
    [3, "Document preparation", "COMPLETED", 49000],
    [4, "Visa application", "CURRENT", 49000],
  ] as const;
  for (const [order, name, status, priceCents] of phases) {
    await prisma.applicationPhase.upsert({
      where: { applicationId_order: { applicationId: application.id, order } },
      update: { name, status, priceCents },
      create: { applicationId: application.id, order, name, status, priceCents },
    });
  }
  return NextResponse.json({ ok: true, users: [student.email, advisor.email] });
}
