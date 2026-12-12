"use client";

import { useMemo, useState } from "react";
import { useToast } from "../../components/toast-provider";
import { useConfirm } from "../../components/confirm-provider";
import InfoTip from "../../components/info-tip";
import Icon from "../../components/portal-icon";
import { useT } from "../../components/i18n-provider";

type Phase = { id: string; order: number; name: string; priceCents: number; isActive: boolean };
type Draft = { id: string; name: string; price: string; isActive: boolean; isNew: boolean };

const toDraft = (phase: Phase): Draft => ({ id: phase.id, name: phase.name, price: (phase.priceCents / 100).toFixed(2), isActive: phase.isActive, isNew: false });
const toCents = (value: string) => Math.round(Number(value.replace(",", ".")) * 100);

export default function PhaseTemplateEditor({ initial, activeCounts = {} }: { initial: Phase[]; activeCounts?: Record<number, number> }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const t = useT();
  const [saved, setSaved] = useState(initial);
  const [drafts, setDrafts] = useState(() => initial.map(toDraft));
  const [busy, setBusy] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);

  const changes = useMemo(() => {
    const byId = new Map(saved.map((phase) => [phase.id, phase]));
    let added = 0, removed = 0, archived = 0, restored = 0, renamed = 0, priced = 0;
    for (const draft of drafts) {
      const original = byId.get(draft.id);
      if (!original) { added++; continue; }
      if (original.name !== draft.name.trim()) renamed++;
      if (original.priceCents !== toCents(draft.price)) priced++;
      if (original.isActive && !draft.isActive) archived++;
      if (!original.isActive && draft.isActive) restored++;
    }
    removed = saved.filter((phase) => !drafts.some((draft) => draft.id === phase.id)).length;
    const reordered = drafts.filter((draft) => byId.has(draft.id)).map((draft) => draft.id).join() !== saved.filter((phase) => drafts.some((draft) => draft.id === phase.id)).map((phase) => phase.id).join();
    const parts = [
      added && t("phases added: {count}", { count: added }),
      removed && t("deleted: {count}", { count: removed }),
      archived && t("archived: {count}", { count: archived }),
      restored && t("made active: {count}", { count: restored }),
      renamed && t("names changed: {count}", { count: renamed }),
      priced && t("prices changed: {count}", { count: priced }),
      reordered && t("order changed"),
    ].filter(Boolean) as string[];
    const count = added + removed + archived + restored + renamed + priced + (reordered ? 1 : 0);
    return { count, summary: parts.join(t("list separator")) };
  }, [drafts, saved, t]);

  function update(id: string, patch: Partial<Draft>) { setDrafts((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item)); }
  function move(from: number, to: number) {
    if (to < 0 || to >= drafts.length || from === to) return;
    setDrafts((items) => { const next = [...items]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next; });
  }
  function add() { setDrafts((items) => [...items, { id: `new-${Date.now()}`, name: t("New phase"), price: "0.00", isActive: true, isNew: true }]); }
  function discard() {
    void confirm({ title: t("Discard your changes?"), message: t("Unsaved changes ({summary}) will be lost.", { summary: changes.summary }), confirmLabel: t("Discard"), cancelLabel: t("Keep editing"), tone: "danger", icon: "trash", action: () => setDrafts(saved.map(toDraft)) });
  }

  async function save() {
    for (const draft of drafts) {
      if (!draft.name.trim()) { showToast(t("Every phase needs a name."), "error"); return; }
      const cents = toCents(draft.price);
      if (!Number.isFinite(cents) || cents < 0 || cents > 10_000_000) { showToast(t("Enter a price for {name} between €0 and €100,000.", { name: draft.name.trim() }), "error"); return; }
    }
    if (!drafts.some((draft) => draft.isActive)) { showToast(t("Keep at least one phase active."), "error"); return; }
    const ok = await confirm({ title: t("Save the phase template?"), message: t("{summary}. New applications will use the new template; existing applications keep their history.", { summary: `${changes.summary.charAt(0).toUpperCase()}${changes.summary.slice(1)}` }), confirmLabel: t("Save template"), icon: "phases" });
    if (!ok) return;
    setBusy(true);
    try {
      const phases = drafts.map((draft, index) => ({ ...(draft.isNew ? {} : { id: draft.id }), order: index + 1, name: draft.name.trim(), priceCents: toCents(draft.price), isActive: draft.isActive }));
      const response = await fetch("/api/advisor/phase-templates", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phases }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string; phases?: Phase[] };
      if (!response.ok || !body.phases) throw new Error(body.error);
      setSaved(body.phases);
      setDrafts(body.phases.map(toDraft));
      showToast(t("Phases saved. New applications will use them."));
    } catch {
      showToast(t("Could not save the phases. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <section className="portal-card phase-editor-card">
      <div className="card-heading">
        <h2 className="heading-with-tip quiet-title">{t("Template for new students")}<InfoTip label={t("How phases work")}><p>{t("New applications will copy this template. Existing applications keep their current history.")}</p><p>{t("After that each student has their own phases and prices. To change them for one student, open the student and press Edit phases.")}</p><p>{t("Drag or use the arrows to reorder. A phase at €0 can't be paid online, so move the student forward on the Students board.")}</p></InfoTip></h2>
        <button className="secondary-button" type="button" onClick={add} disabled={busy || drafts.length >= 20}><Icon name="plus" size={16} />{t("Add phase")}</button>
      </div>
      <div className="phase-editor-head" aria-hidden="true"><span /><span>#</span><span>{t("Name")}</span><span>{t("Price (EUR)")}</span><span>{t("State")}</span><span /></div>
      <ol className="phase-editor-list">
        {drafts.map((draft, index) => {
          const cents = toCents(draft.price);
          const active = activeCounts[index + 1] ?? 0;
          const note = draft.isNew ? t("Not saved yet") : !draft.isActive ? t("Archived · hidden from new applications") : active ? t("Active applications: {count}", { count: active }) : "";
          return <li className={`phase-editor-row${draft.isActive ? "" : " is-archived"}${dragId === draft.id ? " is-dragging" : ""}`} key={draft.id}
            draggable={!busy}
            onDragStart={(event) => { setDragId(draft.id); event.dataTransfer.effectAllowed = "move"; }}
            onDragEnd={() => setDragId(null)}
            onDragOver={(event) => { event.preventDefault(); if (!dragId || dragId === draft.id) return; const from = drafts.findIndex((item) => item.id === dragId); move(from, index); }}>
            <span className="phase-drag" aria-hidden="true"><Icon name="drag" size={16} /></span>
            <span className="phase-editor-order">{index + 1}</span>
            <label className="phase-editor-name"><span className="sr-only">{t("Name of phase {order}", { order: index + 1 })}</span><input type="text" dir="auto" value={draft.name} maxLength={80} disabled={busy} onChange={(event) => update(draft.id, { name: event.target.value })} />{note ? <small>{note}</small> : null}</label>
            <label className="phase-editor-price"><span className="sr-only">{t("Price (EUR) for {name}", { name: draft.name })}</span><em aria-hidden="true">€</em><input type="text" inputMode="decimal" value={draft.price} disabled={busy} onChange={(event) => update(draft.id, { price: event.target.value })} onBlur={() => { const value = toCents(draft.price); if (Number.isFinite(value) && value >= 0) update(draft.id, { price: (value / 100).toFixed(2) }); }} /></label>
            <button type="button" role="switch" className="phase-state-switch" aria-checked={draft.isActive} aria-label={t("{name} active", { name: draft.name })} disabled={busy} onClick={() => update(draft.id, { isActive: !draft.isActive })}><i aria-hidden="true" /><span>{draft.isActive ? t("Active") : t("Archived")}</span></button>
            <div className="phase-row-tools">
              <button className="icon-button" type="button" aria-label={t("Move {name} up", { name: draft.name })} disabled={busy || index === 0} onClick={() => move(index, index - 1)}><Icon name="chevronDown" size={16} className="flip" /></button>
              <button className="icon-button" type="button" aria-label={t("Move {name} down", { name: draft.name })} disabled={busy || index === drafts.length - 1} onClick={() => move(index, index + 1)}><Icon name="chevronDown" size={16} /></button>
              {draft.isNew || !draft.isActive ? <button className="icon-button danger" type="button" aria-label={t("Delete {name}", { name: draft.name })} disabled={busy} onClick={() => setDrafts((items) => items.filter((item) => item.id !== draft.id))}><Icon name="trash" size={16} /></button> : null}
            </div>
          </li>;
        })}
      </ol>
    </section>
    {changes.count ? <div className="save-bar" role="region" aria-label={t("Unsaved changes")}>
      <p><strong>{t("Unsaved changes: {count}", { count: changes.count })}</strong><span>{changes.summary}</span></p>
      <div><button className="secondary-button" type="button" onClick={discard} disabled={busy}>{t("Discard")}</button><button className="primary-button" type="button" onClick={save} disabled={busy}>{busy ? t("Saving…") : t("Save template")}</button></div>
    </div> : null}
  </>;
}
