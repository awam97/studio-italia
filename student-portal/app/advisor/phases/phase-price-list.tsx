"use client";

import { useState } from "react";
import { useToast } from "../../components/toast-provider";

type StandardPhasePrice = { order: number; name: string; priceCents: number };

const toInput = (cents: number) => (cents / 100).toFixed(2);

export default function PhasePriceList({ prices }: { prices: StandardPhasePrice[] }) {
  const { showToast } = useToast();
  const [drafts, setDrafts] = useState(() => prices.map((price) => ({ ...price, value: toInput(price.priceCents) })));
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = [];
    for (const draft of drafts) {
      const euros = Number(draft.value.replace(",", "."));
      if (!Number.isFinite(euros) || euros < 0 || euros > 100_000) { showToast(`Enter a valid price for ${draft.name} between €0 and €100,000.`, "error"); return; }
      payload.push({ order: draft.order, priceCents: Math.round(euros * 100) });
    }
    setBusy(true);
    try {
      const response = await fetch("/api/advisor/phase-prices", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prices: payload }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string; prices?: StandardPhasePrice[]; updatedPhases?: number };
      if (!response.ok || !body.prices) { showToast(body.error ?? "Could not save the prices.", "error"); return; }
      setDrafts(body.prices.map((price) => ({ ...price, value: toInput(price.priceCents) })));
      showToast(body.updatedPhases ? `Prices saved. ${body.updatedPhases} unpaid phase${body.updatedPhases === 1 ? "" : "s"} updated.` : "Prices saved.");
    } catch {
      showToast("Could not save the prices. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <section className="portal-card phase-editor-card">
    <div className="card-heading"><div><span className="phase-eyebrow">STANDARD PRICES</span><h2>Phase prices</h2><p className="phase-editor-subtitle">One price list for every application.</p></div><span className="status-pill">{drafts.length} standard phases</span></div>
    <div className="phase-editor-note">New applications use these prices. Saving also updates every existing phase that is not completed and has no payment started; paid or processing phases keep the price the student paid. A phase priced at €0 cannot be paid online, so move the student forward on the Students board instead.</div>
    <form className="phase-price-form" onSubmit={save}>
      <div className="phase-editor-list">{drafts.map((draft) => <article className="phase-editor-row phase-price-row" key={draft.order}><div className="phase-editor-order">{draft.order}</div><div className="phase-editor-name"><span>Standard phase</span><strong>{draft.name}</strong></div><label><span>Price (EUR)</span><div className="phase-editor-price"><input type="number" min="0" max="100000" step="0.01" inputMode="decimal" value={draft.value} disabled={busy} onChange={(event) => setDrafts((current) => current.map((item) => item.order === draft.order ? { ...item, value: event.target.value } : item))} /><small>€</small></div></label></article>)}</div>
      <button className="primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save prices"}</button>
    </form>
  </section>;
}
