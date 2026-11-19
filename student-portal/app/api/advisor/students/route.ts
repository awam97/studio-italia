import { NextResponse } from "next/server";
import { getAdvisorStudents } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";

export async function GET() {
  const session = await requireSession("advisor_admin");
  return NextResponse.json({ students: await getAdvisorStudents(session.userId) });
}
