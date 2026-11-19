import { NextResponse } from "next/server";
import { updateAdvisorPhase, type AdvisorPhaseUpdate } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";

export async function PATCH(request: Request, context: { params: Promise<{ phaseId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { phaseId } = await context.params;
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const update: AdvisorPhaseUpdate = {};
  if (body.status !== undefined) {
    if (typeof body.status !== "string" || !["LOCKED", "CURRENT", "COMPLETED"].includes(body.status)) return NextResponse.json({ error: "Invalid phase status" }, { status: 400 });
    update.status = body.status as AdvisorPhaseUpdate["status"];
  }
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 120) return NextResponse.json({ error: "Phase name must contain between 2 and 120 characters" }, { status: 400 });
    update.name = body.name.trim();
  }
  if (body.priceCents !== undefined) {
    if (typeof body.priceCents !== "number" || !Number.isInteger(body.priceCents) || body.priceCents < 0 || body.priceCents > 10_000_000) return NextResponse.json({ error: "Phase price must be a valid amount between €0 and €100,000" }, { status: 400 });
    update.priceCents = body.priceCents;
  }
  if (!Object.keys(update).length) return NextResponse.json({ error: "At least one phase field is required" }, { status: 400 });
  const result = await updateAdvisorPhase(phaseId, update, session.userId);
  if ("error" in result) return NextResponse.json({ error: result.error === "PRICE_LOCKED" ? "This phase price cannot change after payment has started" : "Phase not found" }, { status: result.error === "PRICE_LOCKED" ? 409 : 404 });
  return NextResponse.json(result);
}
