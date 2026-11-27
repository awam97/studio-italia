import { NextResponse } from "next/server";
import { createStudentApplication } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";
import { parseStudyDetails } from "../../../../lib/study-catalog";
import { isProgrammeAt } from "../../../../lib/university-profiles";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length < 2 || title.length > 120) return NextResponse.json({ error: "Application name must contain between 2 and 120 characters" }, { status: 400 });
  const details = parseStudyDetails(body);
  if (!details) return NextResponse.json({ error: "Choose a university from the selected country and complete all application details" }, { status: 400 });
  if (details.programme && !isProgrammeAt(details.university, details.programme)) return NextResponse.json({ error: "Choose a programme from the list for this university" }, { status: 400 });
  const result = await createStudentApplication(session.userId, title, details);
  if ("error" in result) return NextResponse.json({ error: result.error === "INVALID_DETAILS" ? "Invalid application details" : "Student account not found" }, { status: result.error === "INVALID_DETAILS" ? 400 : 404 });
  return NextResponse.json(result, { status: 201 });
}
