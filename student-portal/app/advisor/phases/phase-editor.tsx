"use client";

import { useState } from "react";
import { useToast } from "../../components/toast-provider";

type StandardPhase = { order: number; name: string; priceCents: number };
type DraftPhase = StandardPhase & { price: string };

export default function PhaseEditor({ phases }: { phases: StandardPhase[] }) {
  const { showToast } = useToast();
  const [drafts, setDrafts] = useState<DraftPhase[]>(() => phases.map((phase) => ({ ...phase, price: (phase.priceCents / 100).toFixed(2) })));
  const [savingOrder, setSavingOrder] = useState<number | null>(null);

  async function save(phase: DraftPhase) {
    const normalized = phase.price.trim().replace(",", ".");
    const amount = Number(normalized);
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized) || !Number.isFinite(amount) || amount > 100_000) { showToast("Enter a price between €0 and €100,000 with up to two decimals.", "error"); return; }
    setSavingOrder(phase.order);
    try {
      const response = await fetch(`/api/advisor/standard-phases/${phase.order}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ priceCents: Math.round(amount * 100) }) });
      const result = (await response.json()) as { phase?: StandardPhase; error?: string };
      if (!response.ok || !result.phase) { showToast(result.error ?? "Could not save the phase price.", "error"); return; }
      setDrafts((current) => current.map((item) => item.order === phase.order ? { ...result.phase!, price: (result.phase!.priceCents / 100).toFixed(2) } : item));
      showToast(`${phase.name} price saved.`);
    } catch {
      showToast("Could not save the phase price. Check your connection and try again.", "error");
    } finally {
      setSavingOrder(null);
    }
  }

  return <section className="portal-card phase-editor-card standard-phase-card"><div className="card-heading"><div><span className="phase-eyebrow">PHASE SETTINGS</span><h2>Standard phases</h2></div><span className="status-pill">{drafts.length} phases</span></div><div className="phase-editor-list">{drafts.map((phase) => <article className="phase-editor-row standard-phase-row" key={phase.order}><div className="phase-editor-order">{phase.order}</div><div className="phase-editor-name"><span>Phase {phase.order}</span><strong>{phase.name}</strong></div><label><span>Price (EUR)</span><div className="phase-editor-price"><input type="number" min="0" max="100000" step="0.01" inputMode="decimal" value={phase.price} disabled={savingOrder !== null} onChange={(event) => setDrafts((current) => current.map((item) => item.order === phase.order ? { ...item, price: event.target.value } : item))} /><small>€</small></div></label><button className="secondary-button" type="button" disabled={savingOrder !== null} onClick={() => save(phase)}>{savingOrder === phase.order ? "Saving…" : "Save"}</button></article>)}</div></section>;
}
