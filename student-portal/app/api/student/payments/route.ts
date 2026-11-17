import { NextResponse } from "next/server";
import { createPhasePayment, getStudentPayments } from "../../../../lib/local-repository";
import { createStripeCheckoutSession, getPaymentMode } from "../../../../lib/payments";
import { requireSession } from "../../../../lib/session";
import { demoUsers } from "../../../../lib/roles";

export async function GET() {
  const session = await requireSession("student");
  return NextResponse.json(await getStudentPayments(session.userId));
}

export async function POST() {
  const session = await requireSession("student");
  const payment = await createPhasePayment(session.userId);
  if (!payment) return NextResponse.json({ error: "No payable phase is available" }, { status: 409 });
  if (getPaymentMode() === "stripe") {
    const checkout = await createStripeCheckoutSession({
      paymentId: payment.id,
      amountCents: payment.amountCents,
      currency: payment.currency,
      studentEmail: demoUsers.find((user) => user.id === session.userId)?.email ?? "student@example.com",
      phaseName: payment.phaseId,
    });
    return NextResponse.json({ payment, mode: "stripe", checkoutUrl: checkout?.url, message: "Secure checkout created" }, { status: 201 });
  }
  return NextResponse.json({ payment, mode: "local-test", message: "Payment created in local test mode" }, { status: 201 });
}
