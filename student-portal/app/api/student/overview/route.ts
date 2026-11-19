import { NextResponse } from "next/server";
import { getStudentOverview } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";

export async function GET(request: Request) {
  const session = await requireSession("student");
  const applicationId = new URL(request.url).searchParams.get("applicationId") ?? undefined;
  const overview = await getStudentOverview(session.userId, applicationId);

  if (!overview) {
    return NextResponse.json({ error: "Student application not found" }, { status: 404 });
  }

  return NextResponse.json(overview);
}
