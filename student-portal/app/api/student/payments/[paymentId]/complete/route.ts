import { NextResponse } from "next/server";
import { completePhasePayment } from "../../../../../../lib/local-repository";
import { requireSession } from "../../../../../../lib/session";
import { isSameOrigin } from "../../../../../../lib/security";

export async function POST(_request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  if (!isSameOrigin(_request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Local payment simulator is disabled in production" }, { status: 404 });
  const { paymentId } = await params;
  const payment = await completePhasePayment(paymentId, session.userId);
  return payment ? NextResponse.json({ payment }) : NextResponse.json({ error: "Payment not found" }, { status: 404 });
}
