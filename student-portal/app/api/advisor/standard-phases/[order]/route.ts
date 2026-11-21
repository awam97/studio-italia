import { NextResponse } from "next/server";
import { updateStandardPhasePrice } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";

export async function PATCH(request: Request, context: { params: Promise<{ order: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { order: rawOrder } = await context.params;
  const order = Number(rawOrder);
  if (!Number.isInteger(order) || order < 1 || order > 4) return NextResponse.json({ error: "Standard phase not found" }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  const { priceCents } = body as Record<string, unknown>;
  if (typeof priceCents !== "number" || !Number.isInteger(priceCents) || priceCents < 0 || priceCents > 10_000_000) return NextResponse.json({ error: "Enter a price between €0 and €100,000" }, { status: 400 });
  const result = await updateStandardPhasePrice(order, priceCents, session.userId);
  if ("error" in result) return NextResponse.json({ error: result.error === "CONFLICT" ? "Pricing changed in another request. Refresh and try again" : "Standard phase not found" }, { status: result.error === "CONFLICT" ? 409 : 404 });
  return NextResponse.json(result);
}
