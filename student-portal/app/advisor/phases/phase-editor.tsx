"use client";

import { useState } from "react";
import { useToast } from "../../components/toast-provider";

type PhaseStatus = "LOCKED" | "CURRENT" | "COMPLETED";
type Phase = { id: string; applicationId: string; name: string; order: number; status: PhaseStatus; priceCents: number };
type DraftPhase = Phase & { price: string };

export default function PhaseEditor({ application, phases }: { application: { id: string; title: string; studentName: string }; phases: Phase[] }) {
  const { showToast } = useToast();
  const [drafts, setDrafts] = useState<DraftPhase[]>(() => phases.map((phase) => ({ ...phase, price: (phase.priceCents / 100).toFixed(2) })));
  const [savingId, setSavingId] = useState<string | null>(null);

  function updateDraft(id: string, field: "price" | "status", value: string) {
    setDrafts((current) => current.map((phase) => {
      if (phase.id === id) return { ...phase, [field]: value };
      if (field === "status" && value === "CURRENT" && phase.status === "CURRENT") return { ...phase, status: "LOCKED" };
      return phase;
    }));
  }

  async function save(phase: DraftPhase) {
    const price = Number(phase.price.replace(",", "."));
    if (!Number.isFinite(price) || price < 0 || price > 100_000) { showToast("Enter a valid price between €0 and €100,000.", "error"); return; }
    setSavingId(phase.id);
    try {
      const response = await fetch(`/api/advisor/phases/${phase.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ priceCents: Math.round(price * 100), status: phase.status }) });
      const body = (await response.json()) as { phase?: Phase; phases?: Phase[]; error?: string };
      if (!response.ok || !body.phase) { showToast(body.error ?? "Could not save the phase.", "error"); return; }
      setDrafts((current) => (body.phases ?? [body.phase!]).map((item) => ({ ...item, price: (item.priceCents / 100).toFixed(2) })));
      showToast(`Phase ${phase.order} saved.`);
    } catch {
      showToast("Could not save the phase. Check your connection and try again.", "error");
    } finally {
      setSavingId(null);
    }
  }

  return <section className="portal-card phase-editor-card"><div className="card-heading"><div><span className="phase-eyebrow">PHASE SETTINGS</span><h2>{application.title}</h2><p className="phase-editor-subtitle">{application.studentName} · Changes apply to this application only.</p></div><span className="status-pill">{drafts.length} standard phases</span></div><div className="phase-editor-note">Phase names and order are standard for every application. Select one active phase; choosing a new current phase automatically releases the previous one. Prices can be changed until payment starts.</div>{drafts.length ? <div className="phase-editor-list">{drafts.map((phase) => <article className="phase-editor-row" key={phase.id}><div className="phase-editor-order">{phase.order}</div><div className="phase-editor-name"><span>Standard phase</span><strong>{phase.name}</strong></div><label><span>Price (EUR)</span><div className="phase-editor-price"><input type="number" min="0" max="100000" step="0.01" inputMode="decimal" value={phase.price} disabled={savingId !== null} onChange={(event) => updateDraft(phase.id, "price", event.target.value)} /><small>€</small></div></label><label><span>Status</span><select value={phase.status} disabled={savingId !== null} onChange={(event) => updateDraft(phase.id, "status", event.target.value)}><option value="LOCKED">Locked</option><option value="CURRENT">Current</option><option value="COMPLETED">Completed</option></select></label><button className="secondary-button" type="button" disabled={savingId !== null} onClick={() => save(phase)}>{savingId === phase.id ? "Saving…" : "Save"}</button></article>)}</div> : <p className="empty-state">This application has no standard phases yet.</p>}</section>;
}
