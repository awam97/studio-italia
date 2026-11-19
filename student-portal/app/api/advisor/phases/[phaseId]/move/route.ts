import { NextResponse } from "next/server";
import { moveApplicationToPhase } from "../../../../../../lib/local-repository";
import { requireSession } from "../../../../../../lib/session";
import { isSameOrigin } from "../../../../../../lib/security";

export async function POST(request: Request, { params }: { params: Promise<{ phaseId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { phaseId } = await params;
  const phase = await moveApplicationToPhase(phaseId, session.userId);
  return phase ? NextResponse.json({ phase }) : NextResponse.json({ error: "Phase not found" }, { status: 404 });
}
