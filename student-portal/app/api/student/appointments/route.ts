import { NextResponse } from "next/server";
import { isPublishedConsultationSlot } from "../../../../lib/appointments";
import { bookAppointment, getStudentAppointments } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin, validIsoDate } from "../../../../lib/security";

export async function GET(request: Request) {
  const session = await requireSession("student");
  const applicationId = new URL(request.url).searchParams.get("applicationId") ?? undefined;
  return NextResponse.json({ appointments: await getStudentAppointments(session.userId, applicationId) });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  let body: { applicationId?: string; startsAt?: string; endsAt?: string };
  try { body = (await request.json()) as { applicationId?: string; startsAt?: string; endsAt?: string }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (body.applicationId !== undefined && (typeof body.applicationId !== "string" || body.applicationId.length > 120)) return NextResponse.json({ error: "Invalid application" }, { status: 400 });
  if (!validIsoDate(body.startsAt) || !validIsoDate(body.endsAt)) return NextResponse.json({ error: "Valid start and end times are required" }, { status: 400 });
  if (!isPublishedConsultationSlot(body.startsAt, body.endsAt)) return NextResponse.json({ error: "Choose one of the published 30-minute weekday slots in Rome time" }, { status: 400 });
  const result = await bookAppointment({ studentId: session.userId, applicationId: body.applicationId, startsAt: body.startsAt, endsAt: body.endsAt });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 404 });
  if (result.conflict) return NextResponse.json({ error: "That time is no longer available" }, { status: 409 });
  return NextResponse.json(result, { status: 201 });
}
