import { NextResponse } from "next/server";
import { MAX_PHASE_PRICE_CENTS, sharePhasePrice } from "../../../../../../lib/local-repository";
import { requireSession } from "../../../../../../lib/session";
import { isSameOrigin } from "../../../../../../lib/security";

// The advisor confirms a phase for one student and shares its price: the student can then see and pay it.
export async function POST(request: Request, context: { params: Promise<{ phaseId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { phaseId } = await context.params;
  let body: { priceCents?: unknown };
  try { body = (await request.json()) as { priceCents?: unknown }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const priceCents = body?.priceCents;
  if (typeof priceCents !== "number" || !Number.isInteger(priceCents) || priceCents <= 0 || priceCents > MAX_PHASE_PRICE_CENTS) return NextResponse.json({ error: "Enter a price above €0 and up to €100,000." }, { status: 400 });
  const result = await sharePhasePrice(phaseId, session.userId, priceCents);
  if ("error" in result) {
    const [message, status] = result.error === "NOT_FOUND" ? ["Phase not found", 404] : result.error === "COMPLETED" ? ["This phase is already complete.", 409] : result.error === "HAS_PAYMENT" ? ["This phase already has a payment. Edit the payment record instead.", 409] : ["Enter a price above €0 and up to €100,000.", 400];
    return NextResponse.json({ error: message }, { status: status as number });
  }
  return NextResponse.json(result);
}
