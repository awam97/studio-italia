import { NextResponse } from "next/server";
import { requestStudentDocument } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const applicationId = typeof body.applicationId === "string" ? body.applicationId.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const advisorNote = typeof body.advisorNote === "string" ? body.advisorNote.trim() : "";
  if (!applicationId || applicationId.length > 120) return NextResponse.json({ error: "Choose an application" }, { status: 400 });
  if (name.length < 2 || name.length > 120) return NextResponse.json({ error: "Document name must contain between 2 and 120 characters" }, { status: 400 });
  if (advisorNote.length > 500) return NextResponse.json({ error: "Instructions must be 500 characters or fewer" }, { status: 400 });
  const document = await requestStudentDocument(session.userId, applicationId, name, advisorNote || undefined);
  return document ? NextResponse.json({ document }, { status: 201 }) : NextResponse.json({ error: "Application not found" }, { status: 404 });
}
