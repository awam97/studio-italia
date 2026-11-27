"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../../components/toast-provider";
import InfoTip from "../../components/info-tip";
import Icon from "../../components/portal-icon";
import { formatEuro, paymentStatusChip } from "../../../lib/phase-display";

type Payment = { id: string; phaseId: string; amountCents: number; currency: string; status: string; advisorNote: string; createdAt: string; paidAt?: string; canManage: boolean };
type Phase = { id: string; name: string; order: number; status: string; priceCents: number };
type Application = { id: string; title: string; studentName: string; studentEmail: string; phases: Phase[]; payments: Payment[] };

const shortDate = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Rome" }).format(new Date(iso));

export default function PaymentManager({ application }: { application: Application }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [payments, setPayments] = useState(() => application.payments.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  function edit(payment: Payment) {
    setEditingId(payment.id);
    setConfirmDeleteId(null);
    setAmount((payment.amountCents / 100).toFixed(2));
    setNote(payment.advisorNote);
  }

  async function save(payment: Payment) {
    const value = Number(amount.replace(",", "."));
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount) || !Number.isFinite(value) || value > 100_000) { showToast("Enter an amount between €0 and €100,000 with at most two decimals.", "error"); return; }
    if (note.length > 500) { showToast("The note must be 500 characters or less.", "error"); return; }
    setBusyId(payment.id);
    try {
      const response = await fetch(`/api/advisor/payments/${encodeURIComponent(payment.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amountCents: Math.round(value * 100), advisorNote: note }) });
      const body = (await response.json()) as { payment?: { amountCents: number; advisorNote?: string }; error?: string };
      if (!response.ok || !body.payment) { showToast(body.error ?? "Could not update the payment.", "error"); router.refresh(); return; }
      setPayments((current) => current.map((item) => item.id === payment.id ? { ...item, amountCents: body.payment!.amountCents, advisorNote: body.payment!.advisorNote ?? "" } : item));
      setEditingId(null);
      showToast("Payment record updated.");
      router.refresh();
    } catch {
      showToast("Could not update the payment. Check your connection and try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(payment: Payment) {
    setBusyId(payment.id);
    try {
      const response = await fetch(`/api/advisor/payments/${encodeURIComponent(payment.id)}`, { method: "DELETE" });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) { showToast(body.error ?? "Could not delete the payment.", "error"); router.refresh(); return; }
      setPayments((current) => current.filter((item) => item.id !== payment.id));
      setConfirmDeleteId(null);
      showToast("Unpaid payment record deleted.");
      router.refresh();
    } catch {
      showToast("Could not delete the payment. Check your connection and try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  const phaseRows = application.phases.slice().sort((a, b) => a.order - b.order).map((phase) => ({ phase, phasePayments: payments.filter((payment) => payment.phaseId === phase.id) }));
  const orphanPayments = payments.filter((payment) => !application.phases.some((phase) => phase.id === payment.phaseId));
  const rows: { key: string; name: string; payment?: Payment; phase?: Phase }[] = [
    ...phaseRows.flatMap(({ phase, phasePayments }) => phasePayments.length ? phasePayments.map((payment) => ({ key: payment.id, name: phase.name, payment, phase })) : [{ key: phase.id, name: phase.name, phase }]),
    ...orphanPayments.map((payment) => ({ key: payment.id, name: "Application phase", payment })),
  ];

  return <section className="portal-card advisor-payment-card">
    <div className="card-heading"><h2 className="heading-with-tip">{application.studentName}<InfoTip label="About payment records"><p>Unpaid records can be edited or deleted. Paid records are read only; refunds are made in Stripe.</p></InfoTip></h2></div>
    <ul className="advisor-payment-list">
      {rows.map(({ key, name, payment, phase }) => {
        const chip = payment ? paymentStatusChip[payment.status] ?? { label: payment.status.toLowerCase(), tone: "grey" as const } : { label: phase?.status === "COMPLETED" ? "Included" : "Not due", tone: "grey" as const };
        const detail = payment ? payment.status === "PAID" ? `Paid ${shortDate(payment.paidAt ?? payment.createdAt)}` : `Created ${shortDate(payment.createdAt)}${payment.advisorNote ? ` · note: ${payment.advisorNote}` : ""}` : "Not created";
        const isEditing = payment && editingId === payment.id;
        return <li className="advisor-payment-row" key={key}>
          <div className="advisor-payment-summary">
            <p><strong>{name}</strong><small>{detail}</small></p>
            <strong className="advisor-payment-amount">{formatEuro(payment?.amountCents ?? phase?.priceCents ?? 0)}</strong>
            <span className={`chip chip-${chip.tone}`}>{payment?.status === "REQUIRES_PAYMENT" ? "Unpaid" : chip.label}</span>
            <div className="advisor-payment-actions">
              {payment?.canManage && !isEditing ? confirmDeleteId === payment.id
                ? <><span className="muted-label">Delete this record?</span><button className="secondary-button" type="button" disabled={busyId !== null} onClick={() => setConfirmDeleteId(null)}>Keep</button><button className="danger-button" type="button" disabled={busyId !== null} onClick={() => remove(payment)}>{busyId === payment.id ? "Deleting…" : "Delete"}</button></>
                : <><button className="secondary-button" type="button" disabled={busyId !== null} onClick={() => edit(payment)}><Icon name="edit" size={14} />Edit</button><button className="icon-button danger" type="button" aria-label={`Delete unpaid record for ${name}`} disabled={busyId !== null} onClick={() => { setEditingId(null); setConfirmDeleteId(payment.id); }}><Icon name="trash" size={16} /></button></>
                : payment && !isEditing ? <span className="muted-label" title="Read only"><Icon name="lock" size={14} /><span className="sr-only">Read only</span></span> : null}
            </div>
          </div>
          {isEditing ? <div className="advisor-payment-editor">
            <label>Amount (EUR)<input type="text" inputMode="decimal" value={amount} disabled={busyId !== null} onChange={(event) => setAmount(event.target.value)} /></label>
            <label>Internal note<input type="text" value={note} maxLength={500} disabled={busyId !== null} placeholder="Only advisors see this" onChange={(event) => setNote(event.target.value)} /></label>
            <div className="advisor-payment-editor-actions"><button className="secondary-button" type="button" disabled={busyId !== null} onClick={() => setEditingId(null)}>Cancel</button><button className="primary-button" type="button" disabled={busyId !== null} onClick={() => save(payment)}>{busyId === payment.id ? "Saving…" : "Save changes"}</button></div>
          </div> : null}
        </li>;
      })}
    </ul>
    {!rows.length ? <p className="muted-line">This application has no phases or payments yet.</p> : null}
  </section>;
}
