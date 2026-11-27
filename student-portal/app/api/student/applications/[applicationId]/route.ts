import { NextResponse } from "next/server";
import { updateStudentApplicationDetails } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";
import { parseStudyDetails } from "../../../../../lib/study-catalog";
import { isProgrammeAt } from "../../../../../lib/university-profiles";

export async function PATCH(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  const { applicationId } = await context.params;
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const details = parseStudyDetails(body);
  if (!details) return NextResponse.json({ error: "Choose a university from the selected country and complete all application details" }, { status: 400 });
  if (details.programme && !isProgrammeAt(details.university, details.programme)) return NextResponse.json({ error: "Choose a programme from the list for this university" }, { status: 400 });
  const result = await updateStudentApplicationDetails(applicationId, session.userId, details);
  if ("error" in result) {
    if (result.error === "LOCKED") return NextResponse.json({ error: "Completed applications can no longer be changed" }, { status: 409 });
    return NextResponse.json({ error: result.error === "INVALID_DETAILS" ? "Invalid application details" : "Application not found" }, { status: result.error === "INVALID_DETAILS" ? 400 : 404 });
  }
  return NextResponse.json(result);
}
