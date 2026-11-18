import { NextResponse } from "next/server";
import Stripe from "stripe";
import { completePhasePayment, failPhasePayment } from "../../../../lib/local-repository";
import { constructStripeEvent } from "../../../../lib/payments";

export const runtime = "nodejs";

function getPaymentCheckoutSession(event: Stripe.Event) {
  const session = event.data.object as Stripe.Checkout.Session;
  const paymentId = session.metadata?.paymentId;
  return session.mode === "payment" && typeof paymentId === "string" ? { session, paymentId } : null;
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing Stripe signature" }, { status: 400 });

  let event: Stripe.Event | null;
  try { event = constructStripeEvent(await request.text(), signature); } catch { return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 400 }); }
  if (!event) return NextResponse.json({ error: "Stripe webhook is not configured" }, { status: 503 });

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const checkout = getPaymentCheckoutSession(event);
    if (checkout?.session.payment_status === "paid") await completePhasePayment(checkout.paymentId, undefined, { providerRef: checkout.session.id, amountCents: checkout.session.amount_total ?? undefined, currency: checkout.session.currency ?? undefined });
  } else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    const checkout = getPaymentCheckoutSession(event);
    if (checkout) await failPhasePayment(checkout.paymentId);
  }

  return NextResponse.json({ received: true });
}
