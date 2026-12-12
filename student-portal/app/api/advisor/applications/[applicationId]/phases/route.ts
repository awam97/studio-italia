import { NextResponse } from "next/server";
import { updateStudentPhases } from "../../../../../../lib/local-repository";
import type { StudentPhaseEdit } from "../../../../../../lib/student-phases";
import { requireSession } from "../../../../../../lib/session";
import { isSameOrigin } from "../../../../../../lib/security";

const MESSAGES: Record<string, [string, number]> = {
  INVALID_PHASES: ["Every phase needs a name (up to 80 characters) and a price between €0 and €100,000. Keep 1 to 20 phases.", 400],
  UNKNOWN_PHASE: ["The phases changed in another window. Refresh and try again.", 409],
  CANNOT_REMOVE: ["Only upcoming phases with no payments can be removed.", 409],
  FIXED_ORDER: ["Completed phases and the current phase stay at the top, in their order.", 409],
  LOCKED_PHASE: ["Completed or paid phases can't be renamed or repriced.", 409],
  SHARED_PRICE: ["This price is already shared. Use Change price on the Payments tab so the student is told.", 409],
  CONFLICT: ["The phases changed in another window. Refresh and try again.", 409],
  NOT_FOUND: ["Application not found", 404],
};

// Replaces this student's own phases: { phases: [{ id?, name, priceCents }] } in the new order.
// Phases without an id are added; existing phases left out are removed.
export async function PUT(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { applicationId } = await context.params;
  const body = await request.json().catch(() => null) as { phases?: unknown } | null;
  if (!body || !Array.isArray(body.phases)) return NextResponse.json({ error: MESSAGES.INVALID_PHASES[0] }, { status: 400 });
  const result = await updateStudentPhases(applicationId, session.userId, body.phases as StudentPhaseEdit[]);
  if ("error" in result) {
    const [message, status] = MESSAGES[result.error] ?? MESSAGES.CONFLICT;
    return NextResponse.json({ error: message, code: result.error }, { status });
  }
  return NextResponse.json(result);
}
