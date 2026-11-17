import { NextResponse } from "next/server";
import { bookAppointment, getStudentAppointments } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";

export async function GET() {
  const session = await requireSession("student");
  return NextResponse.json({ appointments: await getStudentAppointments(session.userId) });
}

export async function POST(request: Request) {
  const session = await requireSession("student");
  const body = (await request.json()) as { startsAt?: string; endsAt?: string };
  if (!body.startsAt || !body.endsAt) return NextResponse.json({ error: "A start and end time are required" }, { status: 400 });
  const result = await bookAppointment({ studentId: session.userId, startsAt: body.startsAt, endsAt: body.endsAt });
  if (result.conflict) return NextResponse.json({ error: "That time is no longer available" }, { status: 409 });
  return NextResponse.json(result, { status: 201 });
}
