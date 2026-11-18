import { NextResponse } from "next/server";
import { getStudentOverview } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";

export async function GET() {
  const session = await requireSession("student");
  const overview = await getStudentOverview(session.userId);

  if (!overview) {
    return NextResponse.json({ error: "Student application not found" }, { status: 404 });
  }

  return NextResponse.json(overview);
}
