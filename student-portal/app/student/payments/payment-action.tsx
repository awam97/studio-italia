"use client";

import { useState } from "react";

type PaymentMode = "stripe" | "local-test";

export default function PaymentAction({ existingPaymentId, applicationId, mode }: { existingPaymentId?: string; applicationId?: string; mode: PaymentMode }) {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [localPaymentId, setLocalPaymentId] = useState(mode === "local-test" ? existingPaymentId ?? "" : "");

  async function startPayment() {
    setLoading(true);
    const response = await fetch("/api/student/payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId }) });
    const body = (await response.json()) as { message?: string; error?: string; checkoutUrl?: string; payment?: { id: string } };
    if (response.ok && body.checkoutUrl) window.location.assign(body.checkoutUrl);
    if (response.ok && !body.checkoutUrl && body.payment?.id && mode === "local-test") setLocalPaymentId(body.payment.id);
    setMessage(response.ok ? body.message ?? "Payment created" : body.error ?? "Payment could not be created");
    setLoading(false);
  }

  async function completeLocalPayment() {
    if (!localPaymentId) return;
    setLoading(true);
    const response = await fetch(`/api/student/payments/${localPaymentId}/complete`, { method: "POST" });
    setMessage(response.ok ? "Test payment confirmed. Refreshing your journey…" : "Test payment could not be completed.");
    if (response.ok) window.location.reload();
    setLoading(false);
  }

  return <>{mode === "stripe" || !localPaymentId ? <button className="primary-button payment-button" onClick={startPayment} disabled={loading}>{loading ? "Opening secure checkout…" : "Continue to secure payment →"}</button> : <button className="secondary-button payment-button" onClick={completeLocalPayment} disabled={loading}>{loading ? "Confirming…" : "Complete local test payment"}</button>}{message ? <small className="payment-feedback">{message}</small> : null}</>;
}
