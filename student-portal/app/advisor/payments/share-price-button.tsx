"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "../../components/compact-ui";
import Icon from "../../components/portal-icon";
import { useToast } from "../../components/toast-provider";
import { useT } from "../../components/i18n-provider";
import { formatEuro } from "../../../lib/phase-display";

type Props = { phaseId: string; phaseName: string; studentName: string; priceCents: number; shared: boolean; compact?: boolean };

/**
 * Phase prices stay hidden from the student until the advisor confirms the phase here.
 * The popup lets the advisor keep the standard price or set one for this student only.
 */
export default function SharePriceButton({ phaseId, phaseName, studentName, priceCents, shared, compact = false }: Props) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function openDialog() {
    setAmount(priceCents > 0 ? (priceCents / 100).toFixed(2) : "");
    setError("");
    setOpen(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(amount.trim().replace(",", "."));
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount.trim()) || !Number.isFinite(value) || value <= 0 || value > 100_000) { setError(t("Enter a price above €0 and up to €100,000.")); return; }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/advisor/phases/${encodeURIComponent(phaseId)}/share-price`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ priceCents: Math.round(value * 100) }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { setError(body.error ? t.dynamic(body.error) : t("Could not share the price.")); return; }
      setOpen(false);
      showToast(t("{phase} price shared with {name}.", { phase: phaseName, name: studentName }));
      router.refresh();
    } catch {
      setError(t("Could not share the price. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  }

  const title = shared ? t("Change {phase} price", { phase: phaseName }) : t("Share {phase} price", { phase: phaseName });
  return <>
    <button className={shared ? "secondary-button" : compact ? "secondary-button" : "primary-button"} type="button" aria-haspopup="dialog" onClick={openDialog}>
      <Icon name={shared ? "edit" : "send"} size={14} />{shared ? t("Change price") : t("Share price")}
    </button>
    <Modal open={open} onClose={() => { if (!busy) setOpen(false); }} title={title}>
      <form className="portal-modal-form" onSubmit={submit}>
        <p className="muted-line">{shared
          ? t("{name} already sees {amount}. The new price replaces it and {name} is told.", { name: studentName, amount: formatEuro(priceCents, t) })
          : t("{name} sees this price only after you share it. They can then pay it and get a notification and an email.", { name: studentName })}</p>
        <label><span>{t("Price for {name} (EUR, VAT included)", { name: studentName })}</span><input type="text" inputMode="decimal" autoFocus value={amount} disabled={busy} onChange={(event) => setAmount(event.target.value)} aria-invalid={error ? true : undefined} /></label>
        {!shared && priceCents > 0 ? <small className="muted-line">{t("Standard price: {amount}. Change it to give this student a different price.", { amount: formatEuro(priceCents, t) })}</small> : null}
        {error ? <small className="archive-form-error" role="alert">{error}</small> : null}
        <div className="portal-modal-actions">
          <button className="secondary-button" type="button" disabled={busy} onClick={() => setOpen(false)}>{t("Cancel")}</button>
          <button className="primary-button" type="submit" disabled={busy}>{busy ? t("Sharing…") : shared ? t("Update price") : t("Share price")}</button>
        </div>
      </form>
    </Modal>
  </>;
}
