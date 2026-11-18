import { NextResponse } from "next/server";
import { bookAppointment, getStudentAppointments } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { validIsoDate } from "../../../../lib/security";

export async function GET() {
  const session = await requireSession("student");
  return NextResponse.json({ appointments: await getStudentAppointments(session.userId) });
}

export async function POST(request: Request) {
  const session = await requireSession("student");
  const body = (await request.json()) as { startsAt?: string; endsAt?: string };
  if (!validIsoDate(body.startsAt) || !validIsoDate(body.endsAt)) return NextResponse.json({ error: "Valid start and end times are required" }, { status: 400 });
  const start = new Date(body.startsAt);
  const end = new Date(body.endsAt);
  if (start <= new Date() || end <= start || end.getTime() - start.getTime() > 2 * 60 * 60 * 1000) return NextResponse.json({ error: "Appointment time is invalid" }, { status: 400 });
  const result = await bookAppointment({ studentId: session.userId, startsAt: body.startsAt, endsAt: body.endsAt });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 404 });
  if (result.conflict) return NextResponse.json({ error: "That time is no longer available" }, { status: 409 });
  return NextResponse.json(result, { status: 201 });
}
