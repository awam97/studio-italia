import { NextResponse } from "next/server";
import { cancelAdvisorAppointment } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";

export async function DELETE(_request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  if (!isSameOrigin(_request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { appointmentId } = await context.params;
  const result = await cancelAdvisorAppointment(appointmentId, session.userId);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 404 });
  return NextResponse.json(result);
}
