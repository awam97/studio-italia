import { NextResponse } from "next/server";
import { updateApplicationDetails, type ApplicationStudyDetails } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";
import { isValidStudyDetails, STUDY_TYPES, getStudyCountry, type StudyType } from "../../../../../lib/study-catalog";

export async function PATCH(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { applicationId } = await context.params;
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const details: ApplicationStudyDetails = {
    country: typeof body.country === "string" ? body.country.trim() : "",
    university: typeof body.university === "string" ? body.university.trim() : "",
    applicationDate: typeof body.applicationDate === "string" ? body.applicationDate.trim() : "",
    studyType: typeof body.studyType === "string" ? body.studyType as StudyType : "" as StudyType,
  };
  if (!getStudyCountry(details.country) || !isValidStudyDetails(details) || !STUDY_TYPES.some((type) => type.value === details.studyType)) {
    return NextResponse.json({ error: "Choose a university from the selected country and complete all application details" }, { status: 400 });
  }
  const result = await updateApplicationDetails(applicationId, session.userId, details);
  if ("error" in result) {
    return NextResponse.json({ error: result.error === "INVALID_DETAILS" ? "Invalid application details" : "Application not found" }, { status: result.error === "INVALID_DETAILS" ? 400 : 404 });
  }
  return NextResponse.json(result);
}
