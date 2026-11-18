import { NextResponse } from "next/server";
import { bookAppointment, getStudentAppointments } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin, validIsoDate } from "../../../../lib/security";

export async function GET() {
  const session = await requireSession("student");
  return NextResponse.json({ appointments: await getStudentAppointments(session.userId) });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  let body: { startsAt?: string; endsAt?: string };
  try { body = (await request.json()) as { startsAt?: string; endsAt?: string }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!validIsoDate(body.startsAt) || !validIsoDate(body.endsAt)) return NextResponse.json({ error: "Valid start and end times are required" }, { status: 400 });
  const start = new Date(body.startsAt);
  const end = new Date(body.endsAt);
  const romeParts = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const startParts = romeParts.formatToParts(start).reduce<Record<string, string>>((parts, part) => ({ ...parts, [part.type]: part.value }), {});
  const endParts = romeParts.formatToParts(end).reduce<Record<string, string>>((parts, part) => ({ ...parts, [part.type]: part.value }), {});
  const startMinutes = Number(startParts.hour) * 60 + Number(startParts.minute);
  const endMinutes = Number(endParts.hour) * 60 + Number(endParts.minute);
  const isWeekday = startParts.weekday !== "Sat" && startParts.weekday !== "Sun";
  if (start <= new Date() || end <= start || end.getTime() - start.getTime() !== 30 * 60 * 1000 || !isWeekday || startParts.weekday !== endParts.weekday || startMinutes < 9 * 60 || endMinutes > 17 * 60) return NextResponse.json({ error: "Choose a 30-minute weekday slot between 09:00 and 17:00 Rome time" }, { status: 400 });
  const result = await bookAppointment({ studentId: session.userId, startsAt: body.startsAt, endsAt: body.endsAt });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 404 });
  if (result.conflict) return NextResponse.json({ error: "That time is no longer available" }, { status: 409 });
  return NextResponse.json(result, { status: 201 });
}
