import { NextResponse } from "next/server";
import { getStandardPhasePrices, updateStandardPhasePrices } from "../../../../lib/local-repository";
import { STANDARD_APPLICATION_PHASES } from "../../../../lib/application-phases";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function GET() {
  await requireSession("advisor_admin");
  return NextResponse.json({ prices: await getStandardPhasePrices() });
}

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  let body: { prices?: unknown };
  try { body = (await request.json()) as { prices?: unknown }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (!Array.isArray(body.prices) || !body.prices.length) return NextResponse.json({ error: "Send a price for at least one standard phase" }, { status: 400 });
  const prices: Array<{ order: number; priceCents: number }> = [];
  for (const item of body.prices) {
    const { order, priceCents } = (item ?? {}) as { order?: unknown; priceCents?: unknown };
    if (typeof order !== "number" || !STANDARD_APPLICATION_PHASES.some((phase) => phase.order === order) || prices.some((price) => price.order === order)) return NextResponse.json({ error: "Unknown or duplicated phase" }, { status: 400 });
    if (typeof priceCents !== "number" || !Number.isInteger(priceCents) || priceCents < 0 || priceCents > 10_000_000) return NextResponse.json({ error: "Phase price must be a valid amount between €0 and €100,000" }, { status: 400 });
    prices.push({ order, priceCents });
  }
  return NextResponse.json(await updateStandardPhasePrices(session.userId, prices));
}
