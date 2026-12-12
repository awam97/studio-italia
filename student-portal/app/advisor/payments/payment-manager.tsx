"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../../components/toast-provider";
import { useConfirm } from "../../components/confirm-provider";
import InfoTip from "../../components/info-tip";
import Icon from "../../components/portal-icon";
import { formatEuro, paymentStatusChip } from "../../../lib/phase-display";
import { useT } from "../../components/i18n-provider";
import type { Translate } from "../../../lib/i18n/translate";
import SharePriceButton from "./share-price-button";

type Payment = { id: string; phaseId: string; amountCents: number; currency: string; status: string; advisorNote: string; createdAt: string; paidAt?: string; canManage: boolean };
type Phase = { id: string; name: string; order: number; status: string; priceCents: number; priceShared: boolean };
type Application = { id: string; title: string; studentName: string; studentEmail: string; phases: Phase[]; payments: Payment[] };

const shortDate = (t: Translate, iso: string) => t.date(iso, { day: "numeric", month: "short", timeZone: "Europe/Rome" });

export default function PaymentManager({ application }: { application: Application }) {
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const t = useT();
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
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount) || !Number.isFinite(value) || value > 100_000) { showToast(t("Enter an amount between €0 and €100,000 with at most two decimals."), "error"); return; }
    if (note.length > 500) { showToast(t("The note must be 500 characters or less."), "error"); return; }
    setBusyId(payment.id);
    try {
      const response = await fetch(`/api/advisor/payments/${encodeURIComponent(payment.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amountCents: Math.round(value * 100), advisorNote: note }) });
      const body = (await response.json()) as { payment?: { amountCents: number; advisorNote?: string }; error?: string };
      if (!response.ok || !body.payment) { showToast(body.error ? t.dynamic(body.error) : t("Could not update the payment."), "error"); router.refresh(); return; }
      setPayments((current) => current.map((item) => item.id === payment.id ? { ...item, amountCents: body.payment!.amountCents, advisorNote: body.payment!.advisorNote ?? "" } : item));
      setEditingId(null);
      showToast(t("Payment record updated."));
      router.refresh();
    } catch {
      showToast(t("Could not update the payment. Check your connection and try again."), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(payment: Payment) {
    setBusyId(payment.id);
    try {
      const response = await fetch(`/api/advisor/payments/${encodeURIComponent(payment.id)}`, { method: "DELETE" });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Could not delete the payment."), "error"); router.refresh(); return false; }
      setPayments((current) => current.filter((item) => item.id !== payment.id));
      showToast(t("Unpaid payment record deleted."));
      router.refresh();
    } catch {
      showToast(t("Could not delete the payment. Check your connection and try again."), "error");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  const phaseRows = application.phases.slice().sort((a, b) => a.order - b.order).map((phase) => ({ phase, phasePayments: payments.filter((payment) => payment.phaseId === phase.id) }));
  const orphanPayments = payments.filter((payment) => !application.phases.some((phase) => phase.id === payment.phaseId));
  // A phase's price can be shared (or changed) until it is complete or has a live payment.
  const canShare = (phase: Phase, phasePayments: Payment[]) => phase.status !== "COMPLETED" && !phasePayments.some((payment) => ["REQUIRES_PAYMENT", "PROCESSING", "PAID"].includes(payment.status));
  const rows: { key: string; name: string; payment?: Payment; phase?: Phase; share?: boolean }[] = [
    ...phaseRows.flatMap(({ phase, phasePayments }) => phasePayments.length ? phasePayments.map((payment, index) => ({ key: payment.id, name: t.dynamic(phase.name), payment, phase, share: index === 0 && canShare(phase, phasePayments) })) : [{ key: phase.id, name: t.dynamic(phase.name), phase, share: canShare(phase, phasePayments) }]),
    ...orphanPayments.map((payment) => ({ key: payment.id, name: t("Application phase"), payment })),
  ];

  return <section className="portal-card advisor-payment-card">
    <div className="card-heading"><h2 className="heading-with-tip quiet-title">{application.studentName}<InfoTip label={t("About payment records")}><p>{t("Students only see a phase's price after you share it. Each student has their own prices: set them here or with Edit phases on the student's page.")}</p><p>{t("Unpaid records can be edited or deleted. Paid records are read only; refunds are made in Stripe.")}</p></InfoTip></h2></div>
    <ul className="advisor-payment-list">
      {rows.map(({ key, name, payment, phase, share }) => {
        const chip = payment ? paymentStatusChip[payment.status] ?? { label: payment.status.toLowerCase(), tone: "grey" as const } : phase?.status === "COMPLETED" ? { label: t("Included"), tone: "grey" as const } : phase?.priceShared ? { label: t("Shared"), tone: "blue" as const } : { label: t("Hidden"), tone: "grey" as const };
        const detail = payment ? payment.status === "PAID" ? t("Paid {date}", { date: shortDate(t, payment.paidAt ?? payment.createdAt) }) : `${t("Created {date}", { date: shortDate(t, payment.createdAt) })}${payment.advisorNote ? ` · ${t("note:")} ${payment.advisorNote}` : ""}` : phase?.status === "COMPLETED" ? t("Not created") : phase?.priceShared ? t("The student sees this price") : t("The student does not see this price yet");
        const isEditing = payment && editingId === payment.id;
        return <li className="advisor-payment-row" key={key}>
          <div className="advisor-payment-summary">
            <p><strong>{name}</strong><small>{detail}</small></p>
            <strong className="advisor-payment-amount">{formatEuro(payment?.amountCents ?? phase?.priceCents ?? 0, t)}</strong>
            <span className={`chip chip-${chip.tone}`}>{payment?.status === "REQUIRES_PAYMENT" ? t("Unpaid") : t.dynamic(chip.label)}</span>
            <div className="advisor-payment-actions">
              {share && phase ? <SharePriceButton phaseId={phase.id} phaseName={name} studentName={application.studentName} priceCents={phase.priceCents} shared={phase.priceShared} /> : null}
              {payment?.canManage && !isEditing
                ? <><button className="secondary-button" type="button" disabled={busyId !== null} onClick={() => edit(payment)}><Icon name="edit" size={14} />{t("Edit")}</button><button className="icon-button danger" type="button" aria-label={t("Delete unpaid record for {name}", { name })} disabled={busyId !== null} onClick={() => { setEditingId(null); void confirm({ title: t("Delete this payment record?"), message: t("The unpaid {amount} record for {name} is removed and {student} is notified. This cannot be undone.", { amount: formatEuro(payment.amountCents, t), name, student: application.studentName }), confirmLabel: t("Delete record"), cancelLabel: t("Keep record"), busyLabel: t("Deleting…"), tone: "danger", icon: "trash", action: () => remove(payment) }); }}><Icon name="trash" size={16} /></button></>
                : payment && !isEditing ? <span className="muted-label" title={t("Read only")}><Icon name="lock" size={14} /><span className="sr-only">{t("Read only")}</span></span> : null}
            </div>
          </div>
          {isEditing ? <div className="advisor-payment-editor">
            <label>{t("Amount (EUR)")}<input type="text" inputMode="decimal" value={amount} disabled={busyId !== null} onChange={(event) => setAmount(event.target.value)} /></label>
            <label>{t("Internal note")}<input type="text" dir="auto" value={note} maxLength={500} disabled={busyId !== null} placeholder={t("Only advisors see this")} onChange={(event) => setNote(event.target.value)} /></label>
            <div className="advisor-payment-editor-actions"><button className="secondary-button" type="button" disabled={busyId !== null} onClick={() => setEditingId(null)}>{t("Cancel")}</button><button className="primary-button" type="button" disabled={busyId !== null} onClick={() => save(payment)}>{busyId === payment.id ? t("Saving…") : t("Save changes")}</button></div>
          </div> : null}
        </li>;
      })}
    </ul>
    {!rows.length ? <p className="muted-line">{t("This application has no phases or payments yet.")}</p> : null}
  </section>;
}
