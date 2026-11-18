import { NextResponse } from "next/server";
import { cancelAppointment } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";

export async function DELETE(_request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  const session = await requireSession("student");
  const { appointmentId } = await context.params;
  const result = await cancelAppointment(appointmentId, session.userId);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.error === "Appointment not found" ? 404 : 409 });
  return NextResponse.json(result);
}
