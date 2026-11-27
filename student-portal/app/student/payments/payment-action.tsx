"use client";

import { useState } from "react";
import { useToast } from "../../components/toast-provider";
import Icon from "../../components/portal-icon";
import { useT } from "../../components/i18n-provider";

type PaymentMode = "stripe" | "local-test";

export default function PaymentAction({ existingPaymentId, applicationId, mode, amountLabel }: { existingPaymentId?: string; applicationId?: string; mode: PaymentMode; amountLabel?: string }) {
  const { showToast } = useToast();
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [localPaymentId, setLocalPaymentId] = useState(mode === "local-test" ? existingPaymentId ?? "" : "");

  async function startPayment() {
    setLoading(true);
    try {
      const response = await fetch("/api/student/payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId }) });
      const body = (await response.json()) as { message?: string; error?: string; checkoutUrl?: string; payment?: { id: string } };
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Payment could not be created."), "error"); return; }
      if (body.checkoutUrl) { showToast(t("Opening secure checkout…"), "info"); window.location.assign(body.checkoutUrl); return; }
      if (body.payment?.id && mode === "local-test") setLocalPaymentId(body.payment.id);
      showToast(body.message ?? t("Payment created."));
    } catch {
      showToast(t("Payment could not be created. Check your connection and try again."), "error");
    } finally {
      setLoading(false);
    }
  }

  async function completeLocalPayment() {
    if (!localPaymentId) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/student/payments/${localPaymentId}/complete`, { method: "POST" });
      if (!response.ok) { showToast(t("Test payment could not be completed."), "error"); return; }
      showToast(t("Test payment confirmed. Refreshing your journey…"));
      window.setTimeout(() => window.location.reload(), 650);
    } catch {
      showToast(t("Test payment could not be completed. Check your connection and try again."), "error");
    } finally {
      setLoading(false);
    }
  }

  return <>{mode === "stripe" || !localPaymentId ? <button className="accent-button payment-button" onClick={startPayment} disabled={loading}>{loading ? t("Opening secure checkout…") : <><Icon name="lock" size={16} />{amountLabel ? t("Pay securely {amount}", { amount: amountLabel }) : t("Pay securely")}</>}</button> : <button className="secondary-button payment-button" onClick={completeLocalPayment} disabled={loading}>{loading ? t("Confirming…") : t("Complete local test payment")}</button>}</>;
}
