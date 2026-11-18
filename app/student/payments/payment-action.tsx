"use client";

import { useState } from "react";

export default function PaymentAction() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function startPayment() {
    setLoading(true);
    const response = await fetch("/api/student/payments", { method: "POST" });
    const body = (await response.json()) as { message?: string; error?: string; checkoutUrl?: string };
    if (response.ok && body.checkoutUrl) window.location.assign(body.checkoutUrl);
    setMessage(response.ok ? body.message ?? "Payment created" : body.error ?? "Payment could not be created");
    setLoading(false);
  }

  return <><button className="primary-button payment-button" onClick={startPayment} disabled={loading}>{loading ? "Creating payment…" : "Continue to secure payment →"}</button>{message ? <small className="payment-feedback">{message}</small> : null}</>;
}
