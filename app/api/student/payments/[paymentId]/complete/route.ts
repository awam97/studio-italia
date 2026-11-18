import { NextResponse } from "next/server";
import { completePhasePayment } from "../../../../../../lib/local-repository";
import { requireSession } from "../../../../../../lib/session";

export async function POST(_request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  const session = await requireSession("student");
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Local payment simulator is disabled in production" }, { status: 404 });
  const { paymentId } = await params;
  const payment = await completePhasePayment(paymentId, session.userId);
  return payment ? NextResponse.json({ payment }) : NextResponse.json({ error: "Payment not found" }, { status: 404 });
}
