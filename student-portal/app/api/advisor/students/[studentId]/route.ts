import { NextResponse } from "next/server";
import { deleteStudentByStaff } from "../../../../../lib/account-deletion";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";

const errors = {
  NOT_FOUND: ["Student not found", 404],
  NOT_YOURS: ["This student also works with another advisor. Ask the IT administrator to delete them.", 403],
  HAS_PAYMENTS: ["This student has paid or processing payments, so their records are kept. Archive the application instead.", 409],
  EMAIL_MISMATCH: ["Type the student's email exactly to confirm", 400],
} as const;

// Permanently deletes a student and everything about them (see lib/account-deletion.ts), to clear out test accounts.
// Body: { confirmEmail } — the student's email, typed by the person deleting.
export async function DELETE(request: Request, context: { params: Promise<{ studentId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { studentId } = await context.params;
  const body = await request.json().catch(() => null) as { confirmEmail?: unknown } | null;
  const result = await deleteStudentByStaff(studentId, { userId: session.userId, role: "advisor_admin" }, typeof body?.confirmEmail === "string" ? body.confirmEmail : "");
  if ("error" in result) {
    const [error, status] = errors[result.error];
    return NextResponse.json({ error, code: result.error }, { status });
  }
  return NextResponse.json(result);
}
