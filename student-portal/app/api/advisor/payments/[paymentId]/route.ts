import { NextResponse } from "next/server";
import { deleteAdvisorPayment, updateAdvisorPayment } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";

type RouteContext = { params: Promise<{ paymentId: string }> };

function paymentError(error: "NOT_FOUND" | "LOCKED") {
  return NextResponse.json({ error: error === "LOCKED" ? "Confirmed or active Stripe payments cannot be changed" : "Payment not found" }, { status: error === "NOT_FOUND" ? 404 : 409 });
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { paymentId } = await context.params;
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  if (typeof body.amountCents !== "number" || !Number.isInteger(body.amountCents) || body.amountCents < 0 || body.amountCents > 10_000_000) return NextResponse.json({ error: "Enter a valid amount between €0 and €100,000" }, { status: 400 });
  if (typeof body.advisorNote !== "string" || body.advisorNote.length > 500) return NextResponse.json({ error: "Note must be 500 characters or less" }, { status: 400 });
  const result = await updateAdvisorPayment(paymentId, session.userId, { amountCents: body.amountCents, advisorNote: body.advisorNote });
  return "error" in result ? paymentError(result.error) : NextResponse.json(result);
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { paymentId } = await context.params;
  const result = await deleteAdvisorPayment(paymentId, session.userId);
  return "error" in result ? paymentError(result.error) : NextResponse.json(result);
}
