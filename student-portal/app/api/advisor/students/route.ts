import { NextResponse } from "next/server";
import { createStudentApplication, getAdvisorStudents, type ApplicationStudyDetails } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";
import { isValidStudyDetails, STUDY_TYPES, getStudyCountry, type StudyType } from "../../../../lib/study-catalog";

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
  const details: ApplicationStudyDetails = {
    country: typeof body.country === "string" ? body.country.trim() : "",
    university: typeof body.university === "string" ? body.university.trim() : "",
    applicationDate: typeof body.applicationDate === "string" ? body.applicationDate.trim() : "",
    studyType: typeof body.studyType === "string" ? body.studyType as StudyType : "" as StudyType,
  };
  if (!studentId) return NextResponse.json({ error: "Choose a student account" }, { status: 400 });
  if (!details.country || !getStudyCountry(details.country)) return NextResponse.json({ error: "Choose a supported study country" }, { status: 400 });
  if (!details.university || !isValidStudyDetails(details)) return NextResponse.json({ error: "Choose a university from the selected country and complete the application details" }, { status: 400 });
  if (!STUDY_TYPES.some((type) => type.value === details.studyType)) return NextResponse.json({ error: "Choose a valid study type" }, { status: 400 });
  if (typeof currentPhasePriceCents !== "number" || !Number.isInteger(currentPhasePriceCents) || currentPhasePriceCents < 0 || currentPhasePriceCents > 10_000_000) return NextResponse.json({ error: "Enter a valid first phase price" }, { status: 400 });
  const result = await createStudentApplication(studentId, session.userId, title, currentPhasePriceCents, details);
  if ("error" in result) return NextResponse.json({ error: result.error === "INVALID_DETAILS" ? "Choose a university from the selected country and complete the application details" : "Student account not found" }, { status: result.error === "INVALID_DETAILS" ? 400 : 404 });
  return NextResponse.json(result, { status: 201 });
}
