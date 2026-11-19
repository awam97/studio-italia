"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import EmptyStateCard from "../../components/empty-state-card";
import { useToast } from "../../components/toast-provider";

type Payment = { id: string; phaseId: string; amountCents: number; currency: string; status: string; advisorNote: string; createdAt: string; canManage: boolean };
type Application = { id: string; title: string; studentName: string; studentEmail: string; phases: { id: string; name: string }[]; payments: Payment[] };

function formatAmount(amountCents: number, currency: string) {
  return new Intl.NumberFormat("en-IE", { style: "currency", currency }).format(amountCents / 100);
}

export default function PaymentManager({ application }: { application: Application }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [payments, setPayments] = useState(() => application.payments.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  function edit(payment: Payment) {
    setEditingId(payment.id);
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
    if (!window.confirm(`Delete this unpaid payment record for ${application.studentName}? This cannot be undone.`)) return;
    setBusyId(payment.id);
    try {
      const response = await fetch(`/api/advisor/payments/${encodeURIComponent(payment.id)}`, { method: "DELETE" });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) { showToast(body.error ?? "Could not delete the payment.", "error"); router.refresh(); return; }
      setPayments((current) => current.filter((item) => item.id !== payment.id));
      setEditingId(null);
      showToast("Unpaid payment record deleted.");
      router.refresh();
    } catch {
      showToast("Could not delete the payment. Check your connection and try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return <section className="portal-card advisor-payment-card">
    <div className="card-heading"><div><span className="phase-eyebrow">PAYMENT HISTORY</span><h2>{application.studentName}</h2><p className="phase-editor-subtitle">{application.title} · {application.studentEmail}</p></div><span className="status-pill">{payments.length} record{payments.length === 1 ? "" : "s"}</span></div>
    <p className="phase-editor-note">Edit the amount or add an internal note for unpaid records. Confirmed payments remain in history; refunds and corrections are handled through Stripe.</p>
    {payments.length ? <div className="advisor-payment-list">{payments.map((payment) => <article className="advisor-payment-row" key={payment.id}>
      <div className="advisor-payment-summary"><div><strong>{application.phases.find((phase) => phase.id === payment.phaseId)?.name ?? "Application phase"}</strong><small>{new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(payment.createdAt))} · {payment.id}</small></div><div className="advisor-payment-amount"><strong>{formatAmount(payment.amountCents, payment.currency)}</strong><span className={`status-pill ${payment.status === "PAID" ? "" : "attention"}`}>{payment.status.toLowerCase().replaceAll("_", " ")}</span></div></div>
      {payment.advisorNote && editingId !== payment.id ? <p className="advisor-payment-note">{payment.advisorNote}</p> : null}
      {editingId === payment.id ? <div className="advisor-payment-editor"><label>Amount (EUR)<input type="number" min="0" max="100000" step="0.01" inputMode="decimal" value={amount} disabled={busyId !== null} onChange={(event) => setAmount(event.target.value)} /></label><label>Internal note<textarea value={note} maxLength={500} rows={3} disabled={busyId !== null} onChange={(event) => setNote(event.target.value)} /></label><div className="advisor-payment-actions"><button className="primary-button" type="button" disabled={busyId !== null} onClick={() => save(payment)}>{busyId === payment.id ? "Saving…" : "Save changes"}</button><button className="secondary-button" type="button" disabled={busyId !== null} onClick={() => setEditingId(null)}>Cancel</button></div></div> : payment.canManage ? <div className="advisor-payment-actions"><button className="secondary-button" type="button" disabled={busyId !== null} onClick={() => edit(payment)}>Edit</button><button className="document-delete-button" type="button" disabled={busyId !== null} onClick={() => remove(payment)}>{busyId === payment.id ? "Deleting…" : "Delete"}</button></div> : null}
    </article>)}</div> : <EmptyStateCard compact eyebrow="PAYMENT HISTORY" title="No payment records" description="Payments for this application will appear here when a student starts a phase checkout." />}
  </section>;
}
