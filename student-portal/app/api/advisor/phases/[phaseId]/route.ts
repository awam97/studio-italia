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
  if (typeof body !== "object" || body === null || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  if (body.name !== undefined) return NextResponse.json({ error: "Phase names are standard and cannot be changed" }, { status: 400 });
  if (body.priceCents !== undefined) return NextResponse.json({ error: "Prices are managed in the standard phases catalog" }, { status: 400 });
  if (typeof body.status !== "string" || !["LOCKED", "CURRENT", "COMPLETED"].includes(body.status)) return NextResponse.json({ error: "Invalid phase status" }, { status: 400 });
  const result = await updateAdvisorPhase(phaseId, { status: body.status as AdvisorPhaseUpdate["status"] }, session.userId);
  if ("error" in result) {
    const message = result.error === "CURRENT_REQUIRED" ? "Each application must keep one active phase" : result.error === "INVALID_TRANSITION" ? "Only the active phase can be completed; choose Current to move the application" : result.error === "PHASE_CONFLICT" ? "The application changed in another request. Refresh and try again" : "Phase not found";
    return NextResponse.json({ error: message }, { status: result.error === "NOT_FOUND" ? 404 : 409 });
  }
  return NextResponse.json(result);
}
