import Stripe from "stripe";

export type PaymentMode = "local-test" | "stripe";

export function getPaymentMode(): PaymentMode {
  return isStripeConfigured() ? "stripe" : "local-test";
}

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.startsWith("sk_") && process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_"));
}

export function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey?.startsWith("sk_")) return null;
  return new Stripe(secretKey, { apiVersion: "2026-10-28.endive" });
}

export async function createStripeCheckoutSession(input: {
  paymentId: string;
  amountCents: number;
  currency: string;
  studentEmail: string;
  phaseName: string;
}) {
  const stripe = getStripeClient();
  if (!stripe) return null;

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  return stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: input.studentEmail,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: input.currency.toLowerCase(),
        unit_amount: input.amountCents,
        product_data: { name: `Studio Italia — ${input.phaseName}` },
      },
    }],
    success_url: `${appUrl}/student/payments?payment=success`,
    cancel_url: `${appUrl}/student/payments?payment=cancelled`,
    metadata: { paymentId: input.paymentId },
  }, { idempotencyKey: `studio-italia-payment-${input.paymentId}` });
}

export function constructStripeEvent(payload: string, signature: string) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) return null;
  return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
}
