"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "../../../components/compact-ui";
import Icon from "../../../components/portal-icon";
import { useToast } from "../../../components/toast-provider";
import { useT } from "../../../components/i18n-provider";
import { MAX_PHASE_NAME_LENGTH, MAX_STUDENT_PHASES, studentPhaseRules } from "../../../../lib/student-phases";
import type { ApplicationPhaseStatus } from "../../../../lib/application-phases";

export type EditablePhase = { id: string; name: string; order: number; status: ApplicationPhaseStatus; priceCents: number; priceShared: boolean; paymentStatuses: string[] };
type Draft = { key: string; id?: string; name: string; price: string; original?: EditablePhase };

const toPrice = (cents: number) => (cents / 100).toFixed(2);
const toCents = (value: string) => Math.round(Number(value.trim().replace(",", ".")) * 100);
const rulesFor = (draft: Draft) => draft.original ? studentPhaseRules(draft.original) : { canRename: true, canReprice: true, canMove: true, canRemove: true };

/**
 * This student's own phases and prices. Starts from the advisor's template when the application
 * is created; editing here never changes other students or the template.
 */
export default function EditStudentPhasesButton({ applicationId, studentName, phases }: { applicationId: string; studentName: string; phases: EditablePhase[] }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function openEditor() {
    setDrafts(phases.slice().sort((a, b) => a.order - b.order).map((phase) => ({ key: phase.id, id: phase.id, name: phase.name, price: toPrice(phase.priceCents), original: phase })));
    setError("");
    setOpen(true);
  }
  const update = (key: string, patch: Partial<Draft>) => setDrafts((items) => items.map((item) => item.key === key ? { ...item, ...patch } : item));
  function move(from: number, to: number) {
    setDrafts((items) => {
      if (to < 0 || to >= items.length || !rulesFor(items[from]).canMove || !rulesFor(items[to]).canMove) return items;
      const next = [...items];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }
  const add = () => setDrafts((items) => [...items, { key: `new-${Date.now()}`, name: "", price: "0.00" }]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    for (const draft of drafts) {
      if (!draft.name.trim()) { setError(t("Every phase needs a name.")); return; }
      const cents = toCents(draft.price);
      if (!/^\d+(?:[.,]\d{1,2})?$/.test(draft.price.trim()) || !Number.isFinite(cents) || cents < 0 || cents > 10_000_000) { setError(t("Enter a price for {name} between €0 and €100,000.", { name: draft.name.trim() })); return; }
    }
    if (!drafts.length) { setError(t("Keep at least one phase.")); return; }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/advisor/applications/${encodeURIComponent(applicationId)}/phases`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phases: drafts.map((draft) => ({ ...(draft.id ? { id: draft.id } : {}), name: draft.name.trim(), priceCents: toCents(draft.price) })) }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { setError(body.error ? t.dynamic(body.error) : t("Could not save the phases. Check your connection and try again.")); return; }
      setOpen(false);
      showToast(t("Phases saved for {name}.", { name: studentName }));
      router.refresh();
    } catch {
      setError(t("Could not save the phases. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button className="secondary-button" type="button" aria-haspopup="dialog" onClick={openEditor}><Icon name="edit" size={14} />{t("Edit phases")}</button>
    <Modal open={open} onClose={() => { if (!busy) setOpen(false); }} title={t("Phases for {name}", { name: studentName })} wide>
      <form className="portal-modal-form student-phase-form" onSubmit={save}>
        <p className="muted-line">{t("Only {name} gets these phases and prices. Prices stay hidden until you share them.", { name: studentName })}</p>
        <div className="student-phase-head" aria-hidden="true"><span>#</span><span>{t("Name")}</span><span>{t("Price (EUR)")}</span><span /></div>
        <ol className="student-phase-list">
          {drafts.map((draft, index) => {
            const rules = rulesFor(draft);
            const status = draft.original?.status;
            const note = !draft.original ? t("New phase")
              : status === "COMPLETED" ? t("Completed")
              : !rules.canRename ? t("Paid or awaiting payment")
              : [status === "CURRENT" ? t("In progress") : "", draft.original.priceShared ? t("Price shared") : ""].filter(Boolean).join(" · ");
            const priceNote = draft.original?.priceShared && rules.canRename ? t("Change a shared price on the Payments tab, so the student is told.") : "";
            return <li key={draft.key} className={`student-phase-row${status ? ` is-${status.toLowerCase()}` : " is-new"}`}>
              <span className="student-phase-order">{index + 1}</span>
              <label className="student-phase-name">
                <span className="sr-only">{t("Name of phase {order}", { order: index + 1 })}</span>
                <input type="text" dir="auto" value={draft.name} maxLength={MAX_PHASE_NAME_LENGTH} placeholder={t("Phase name")} disabled={busy || !rules.canRename} autoFocus={!draft.original && index === drafts.length - 1} onChange={(event) => update(draft.key, { name: event.target.value })} />
                {note ? <small>{note}</small> : null}
              </label>
              <label className="student-phase-price" title={priceNote || undefined}>
                <span className="sr-only">{t("Price (EUR) for {name}", { name: draft.name })}</span>
                <em aria-hidden="true">€</em>
                <input type="text" inputMode="decimal" value={draft.price} disabled={busy || !rules.canReprice} onChange={(event) => update(draft.key, { price: event.target.value })} onBlur={() => { const cents = toCents(draft.price); if (Number.isFinite(cents) && cents >= 0) update(draft.key, { price: toPrice(cents) }); }} />
              </label>
              <div className="phase-row-tools">
                {rules.canMove ? <>
                  <button className="icon-button" type="button" aria-label={t("Move {name} up", { name: draft.name })} disabled={busy || index === 0 || !rulesFor(drafts[index - 1]).canMove} onClick={() => move(index, index - 1)}><Icon name="chevronDown" size={16} className="flip" /></button>
                  <button className="icon-button" type="button" aria-label={t("Move {name} down", { name: draft.name })} disabled={busy || index === drafts.length - 1} onClick={() => move(index, index + 1)}><Icon name="chevronDown" size={16} /></button>
                </> : <span className="student-phase-fixed" title={t("Completed phases and the current phase stay in place.")}><Icon name="lock" size={14} /></span>}
                {rules.canRemove ? <button className="icon-button danger" type="button" aria-label={t("Delete {name}", { name: draft.name })} disabled={busy} onClick={() => setDrafts((items) => items.filter((item) => item.key !== draft.key))}><Icon name="trash" size={16} /></button> : null}
              </div>
            </li>;
          })}
        </ol>
        <button className="secondary-button student-phase-add" type="button" onClick={add} disabled={busy || drafts.length >= MAX_STUDENT_PHASES}><Icon name="plus" size={16} />{t("Add phase")}</button>
        {error ? <small className="archive-form-error" role="alert">{error}</small> : null}
        <div className="portal-modal-actions">
          <button className="secondary-button" type="button" disabled={busy} onClick={() => setOpen(false)}>{t("Cancel")}</button>
          <button className="primary-button" type="submit" disabled={busy}>{busy ? t("Saving…") : t("Save phases")}</button>
        </div>
      </form>
    </Modal>
  </>;
}
