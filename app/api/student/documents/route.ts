import { NextResponse } from "next/server";
import { getStudentOverview } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";

export async function GET() {
  const session = await requireSession("student");
  const overview = await getStudentOverview(session.userId);
  return NextResponse.json({ documents: overview?.documents ?? [] });
}
