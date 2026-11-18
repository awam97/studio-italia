import { NextResponse } from "next/server";
import { cancelAppointment } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";

export async function DELETE(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  const { appointmentId } = await context.params;
  const result = await cancelAppointment(appointmentId, session.userId);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.error === "Appointment not found" ? 404 : 409 });
  return NextResponse.json(result);
}
