import { NextResponse } from "next/server";
import { createStudentApplication, getAdvisorStudents } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function GET() {
  const session = await requireSession("advisor_admin");
  return NextResponse.json({ students: await getAdvisorStudents(session.userId) });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const studentId = typeof body.studentId === "string" && body.studentId.trim().length <= 120 ? body.studentId.trim() : "";
  const title = typeof body.title === "string" && body.title.trim().length <= 120 ? body.title.trim() : "Italy study application";
  const currentPhasePriceCents = body.currentPhasePriceCents === undefined ? 0 : body.currentPhasePriceCents;
  if (!studentId) return NextResponse.json({ error: "Choose a student account" }, { status: 400 });
  if (typeof currentPhasePriceCents !== "number" || !Number.isInteger(currentPhasePriceCents) || currentPhasePriceCents < 0 || currentPhasePriceCents > 10_000_000) return NextResponse.json({ error: "Enter a valid first phase price" }, { status: 400 });
  const result = await createStudentApplication(studentId, session.userId, title, currentPhasePriceCents);
  if ("error" in result) return NextResponse.json({ error: "Student account not found" }, { status: 404 });
  return NextResponse.json(result, { status: 201 });
}
