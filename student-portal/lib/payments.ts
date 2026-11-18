import Stripe from "stripe";

export type PaymentMode = "local-test" | "stripe";

function firstConfigured(...values: Array<string | undefined>) {
  return values.find((value) => value?.trim())?.trim();
}

export function getConfiguredStripeSecretKey() {
  return firstConfigured(process.env.STUDIO_ITALIA_STRIPE_SECRET_KEY, process.env.STRIPE_SECRET_KEY);
}

export function getConfiguredStripeWebhookSecret() {
  return firstConfigured(process.env.STUDIO_ITALIA_STRIPE_WEBHOOK_SECRET, process.env.STRIPE_WEBHOOK_SECRET);
}

export function getPaymentMode(): PaymentMode {
  return isStripeConfigured() ? "stripe" : "local-test";
}

export function isStripeConfigured(): boolean {
  return Boolean(getConfiguredStripeSecretKey()?.startsWith("sk_") && getConfiguredStripeWebhookSecret()?.startsWith("whsec_"));
}

export function getStripeClient() {
  const secretKey = getConfiguredStripeSecretKey();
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
  const webhookSecret = getConfiguredStripeWebhookSecret();
  if (!stripe || !webhookSecret) return null;
  return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
}
