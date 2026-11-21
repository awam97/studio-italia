import { NextResponse } from "next/server";
import { submitStudentApplication, type StudentApplicationInput } from "../../../../lib/local-repository";
import { isValidStudyDetails } from "../../../../lib/study-catalog";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (typeof input.country !== "string" || typeof input.university !== "string" || typeof input.applicationDate !== "string" || typeof input.studyType !== "string" || input.country.length > 100 || input.university.length > 200 || input.applicationDate.length !== 10 || input.studyType.length > 20) return NextResponse.json({ error: "Complete all application details" }, { status: 400 });
  const details = { country: input.country.trim(), university: input.university.trim(), applicationDate: input.applicationDate, studyType: input.studyType } as StudentApplicationInput;
  if (!isValidStudyDetails(details)) return NextResponse.json({ error: "Choose a listed university and a valid application date and study type" }, { status: 400 });
  const result = await submitStudentApplication(session.userId, details);
  if ("error" in result) return NextResponse.json({ error: result.error === "ADVISOR_UNAVAILABLE" ? "An advisor is not available yet. Please contact Studio Italia." : "Application details could not be submitted" }, { status: result.error === "ADVISOR_UNAVAILABLE" ? 409 : result.error === "INVALID_DETAILS" ? 400 : 404 });
  return NextResponse.json(result, { status: 201 });
}
