import { NextResponse } from "next/server";
import { bookAppointment } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin, validIsoDate } from "../../../../lib/security";

const MINUTE = 60 * 1000;

// The advisor schedules a call for one of their students (the student did not book it).
// Any future time works, not only the published slots students pick from.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  let body: { applicationId?: unknown; studentId?: unknown; startsAt?: unknown; endsAt?: unknown };
  try { body = (await request.json()) as typeof body; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (typeof body.applicationId !== "string" || !body.applicationId || body.applicationId.length > 120) return NextResponse.json({ error: "Choose a student" }, { status: 400 });
  if (typeof body.studentId !== "string" || !body.studentId || body.studentId.length > 120) return NextResponse.json({ error: "Choose a student" }, { status: 400 });
  if (!validIsoDate(body.startsAt) || !validIsoDate(body.endsAt)) return NextResponse.json({ error: "Valid start and end times are required" }, { status: 400 });
  const startsAt = new Date(body.startsAt);
  const endsAt = new Date(body.endsAt);
  const minutes = (endsAt.getTime() - startsAt.getTime()) / MINUTE;
  if (startsAt.getTime() < Date.now() - 5 * MINUTE) return NextResponse.json({ error: "Choose a time in the future" }, { status: 400 });
  if (startsAt.getTime() > Date.now() + 366 * 24 * 60 * MINUTE) return NextResponse.json({ error: "Choose a time within the next year" }, { status: 400 });
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 180) return NextResponse.json({ error: "A call lasts between 15 minutes and 3 hours" }, { status: 400 });
  const result = await bookAppointment({ studentId: body.studentId, applicationId: body.applicationId, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), scheduledByAdvisorId: session.userId });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 404 });
  if (result.conflict) return NextResponse.json({ error: "You or the student already have a call at that time" }, { status: 409 });
  return NextResponse.json(result, { status: 201 });
}
