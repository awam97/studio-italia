import { NextResponse } from "next/server";
import { cancelAdvisorAppointment, markAppointmentHeld } from "../../../../../lib/local-repository";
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

// { status: "COMPLETED" } marks a past call as held, so the app stops listing it as missed.
export async function PATCH(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { appointmentId } = await context.params;
  const body = await request.json().catch(() => null) as { status?: unknown } | null;
  if (body?.status !== "COMPLETED") return NextResponse.json({ error: "Only marking a call as held is supported" }, { status: 400 });
  const result = await markAppointmentHeld(appointmentId, session.userId);
  if ("error" in result) return NextResponse.json({ error: result.error === "NOT_STARTED" ? "This call hasn't started yet" : "Appointment not found" }, { status: result.error === "NOT_STARTED" ? 409 : 404 });
  return NextResponse.json({ appointment: result });
}
