import { NextResponse } from "next/server";
import { updateApplicationPhase } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";

export async function PATCH(request: Request, context: { params: Promise<{ phaseId: string }> }) {
  const session = await requireSession("advisor_admin");
  const { phaseId } = await context.params;
  let body: { status?: "LOCKED" | "CURRENT" | "COMPLETED" };
  try { body = (await request.json()) as { status?: "LOCKED" | "CURRENT" | "COMPLETED" }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!body.status || !["LOCKED", "CURRENT", "COMPLETED"].includes(body.status)) return NextResponse.json({ error: "Invalid phase status" }, { status: 400 });
  const phase = await updateApplicationPhase(phaseId, body.status, session.userId);
  return phase ? NextResponse.json({ phase }) : NextResponse.json({ error: "Phase not found" }, { status: 404 });
}
