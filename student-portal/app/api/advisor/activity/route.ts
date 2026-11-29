import { NextResponse } from "next/server";
import { getAdvisorActivity } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";

export async function GET() {
  const session = await requireSession("advisor_admin");
  return NextResponse.json({ activity: await getAdvisorActivity(session.userId) }, { headers: { "Cache-Control": "no-store" } });
}
