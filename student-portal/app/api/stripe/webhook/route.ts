import { NextResponse } from "next/server";
import Stripe from "stripe";
import { completePhasePayment } from "../../../../lib/local-repository";
import { constructStripeEvent } from "../../../../lib/payments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing Stripe signature" }, { status: 400 });

  const event = constructStripeEvent(await request.text(), signature);
  if (!event) return NextResponse.json({ error: "Stripe webhook is not configured" }, { status: 503 });

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const paymentId = session.metadata?.paymentId;
    if (paymentId && session.payment_status === "paid") await completePhasePayment(paymentId);
  }

  return NextResponse.json({ received: true });
}
