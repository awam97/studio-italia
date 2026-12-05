import { NextResponse } from "next/server";
import { createPhasePayment, failPhasePayment, getLocalUser, getStudentPayments } from "../../../../lib/local-repository";
import { createStripeCheckoutSession, getPaymentMode } from "../../../../lib/payments";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function GET(request: Request) {
  const session = await requireSession("student");
  const applicationId = new URL(request.url).searchParams.get("applicationId") ?? undefined;
  return NextResponse.json(await getStudentPayments(session.userId, applicationId));
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  if (process.env.NODE_ENV === "production" && getPaymentMode() !== "stripe") {
    return NextResponse.json({ error: "Online payments are not enabled yet" }, { status: 503 });
  }
  let body: { applicationId?: string } = {};
  try { body = (await request.json()) as { applicationId?: string }; } catch {
    // An empty body is still valid for backwards-compatible callers; the repository selects the latest application.
  }
  if (body.applicationId !== undefined && (typeof body.applicationId !== "string" || body.applicationId.length > 120)) return NextResponse.json({ error: "Invalid application" }, { status: 400 });
  const currentPhase = (await getStudentPayments(session.userId, body.applicationId)).phases.find((phase) => phase.status === "CURRENT");
  if (currentPhase && currentPhase.priceCents <= 0) return NextResponse.json({ error: currentPhase.priceShared === false ? "Your advisor has not shared the price for this phase yet" : "Your advisor has not set a price for this phase yet" }, { status: 409 });
  const payment = await createPhasePayment(session.userId, body.applicationId);
  if (!payment) return NextResponse.json({ error: "No payable phase is available" }, { status: 409 });
  if (getPaymentMode() === "stripe") {
    const phase = (await getStudentPayments(session.userId, body.applicationId)).phases.find((item) => item.id === payment.phaseId);
    let checkout;
    try {
      checkout = await createStripeCheckoutSession({
        paymentId: payment.id,
        amountCents: payment.amountCents,
        currency: payment.currency,
        studentEmail: (await getLocalUser(session.userId))?.email ?? "student@example.com",
        phaseName: phase?.name ?? "Application phase",
      });
    } catch {
      await failPhasePayment(payment.id, session.userId);
      return NextResponse.json({ error: "Unable to create secure checkout session" }, { status: 502 });
    }
    if (!checkout?.url) {
      await failPhasePayment(payment.id, session.userId);
      return NextResponse.json({ error: "Unable to create secure checkout session" }, { status: 502 });
    }
    return NextResponse.json({ payment, mode: "stripe", checkoutUrl: checkout?.url, message: "Secure checkout created" }, { status: 201 });
  }
  return NextResponse.json({ payment, mode: "local-test", message: "Payment created in local test mode" }, { status: 201 });
}
