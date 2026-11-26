import PortalLayout from "../../components/portal-layout";
import Icon from "../../components/portal-icon";
import { paymentStatusChip } from "../../../lib/phase-display";
import { getLocalUser, getStudentOverview, getStudentPayments } from "../../../lib/local-repository";
import { getPaymentMode } from "../../../lib/payments";
import { requireSession } from "../../../lib/session";
import PaymentAction from "./payment-action";

const benefits = [
  ["Eligibility and checklist review", "Advisor validates your visa pathway and requirements."],
  ["Document preparation support", "Guidance for forms, translations, and evidence."],
  ["Appointment preparation", "Final review before your consulate appointment."],
];

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [{ payments, phases }, user, overview] = await Promise.all([getStudentPayments(session.userId, applicationId), getLocalUser(session.userId), getStudentOverview(session.userId, applicationId)]);
  const name = user?.name ?? "Student";
  const currentPhase = phases.find((phase) => phase.status === "CURRENT");
  const existingPayment = currentPhase ? payments.find((payment) => payment.phaseId === currentPhase.id && payment.status !== "FAILED" && payment.status !== "REFUNDED") : undefined;
  const amount = existingPayment?.amountCents ?? currentPhase?.priceCents ?? 0;
  const formattedAmount = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(amount / 100);
  const paymentMode = getPaymentMode();
  const paymentsEnabled = process.env.NODE_ENV !== "production" || paymentMode === "stripe";
  const localPaymentMode = paymentsEnabled && paymentMode === "local-test";
  const awaitingPrice = Boolean(currentPhase && !existingPayment && currentPhase.priceCents <= 0);
  const amountLabel = awaitingPrice ? "To be confirmed" : formattedAmount;
  const sortedPayments = payments.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const paidCurrentPhase = currentPhase ? payments.some((payment) => payment.phaseId === currentPhase.id && payment.status === "PAID") : false;
  const stateChip = existingPayment?.status === "PROCESSING" ? { label: "Processing", tone: "blue" } : awaitingPrice ? { label: "Awaiting phase pricing", tone: "grey" } : currentPhase && !paidCurrentPhase ? { label: "Payment required", tone: "orange" } : { label: "Up to date", tone: "green" };
  const showCheckout = Boolean(currentPhase && !awaitingPrice && !paidCurrentPhase);
  const applicationTitle = overview?.application?.title;

  return (
    <PortalLayout role="student" name={name} initials={getInitials(name)} active="Payments" applications={overview?.applications} applicationId={overview?.application?.id}>
      <div className="portal-heading"><div><h1>Payments</h1><p>Activate your next phase and see what you have paid.</p></div></div>
      <div className="payments-layout">
        {currentPhase && showCheckout ? <section className="portal-card pay-card">
          <span className={`chip chip-${stateChip.tone}`}>{stateChip.label}</span>
          <h2>Activate {currentPhase.name}</h2>
          <p className="muted-line">{applicationTitle ? `${applicationTitle} · ` : ""}phase {currentPhase.order} of {phases.length}</p>
          <ul className="pay-benefits">{benefits.map(([title, description]) => <li key={title}><span aria-hidden="true"><Icon name="check" size={14} strokeWidth={2.4} /></span><div><strong>{title}</strong><small>{description}</small></div></li>)}</ul>
          <p className="pay-rule"><strong>Activation rule.</strong> {currentPhase.name} opens as soon as the payment is confirmed, and your advisor is notified.</p>
          <dl className="pay-summary"><div><dt>{currentPhase.name}</dt><dd>{amountLabel}</dd></div><div><dt>VAT</dt><dd>Included</dd></div><div className="pay-total"><dt>Total due today</dt><dd>{amountLabel}</dd></div></dl>
          {existingPayment?.status === "PROCESSING" ? paymentMode === "stripe" ? <PaymentAction existingPaymentId={existingPayment.id} applicationId={currentPhase.applicationId} mode="stripe" amountLabel={amountLabel} /> : localPaymentMode ? <PaymentAction existingPaymentId={existingPayment.id} applicationId={currentPhase.applicationId} mode="local-test" amountLabel={amountLabel} /> : <p className="payment-feedback">Online payments are temporarily unavailable. Please contact your advisor.</p> : paymentsEnabled ? <PaymentAction applicationId={currentPhase.applicationId} mode={paymentMode === "stripe" ? "stripe" : "local-test"} amountLabel={amountLabel} /> : <p className="payment-feedback"><span className="chip chip-grey">Online checkout pending setup</span> Your advisor will send payment details and can keep preparing this phase meanwhile.</p>}
          <small className="secure-note">{paymentMode === "stripe" ? "Secure checkout · Stripe" : localPaymentMode ? "Local test payment" : ""}</small>
        </section> : <section className="portal-card pay-card pay-card-state">
          <span className={`chip chip-${stateChip.tone}`}>{stateChip.label}</span>
          <h2>{awaitingPrice && currentPhase ? `${currentPhase.name} has no price yet` : "Nothing to pay right now"}</h2>
          <p className="muted-line">{awaitingPrice ? "Your advisor sets the price for each phase. You will be notified when it is ready to pay, or your advisor will move you forward directly." : currentPhase ? `${currentPhase.name} is paid. Your advisor is working on it.` : "Your current phases are paid or waiting for your advisor."}</p>
        </section>}
        <section className="portal-card payment-history-card">
          <div className="card-heading"><h2>Payment history</h2><span className="muted-line small">{sortedPayments.length} record{sortedPayments.length === 1 ? "" : "s"}</span></div>
          {sortedPayments.length ? <table className="data-table"><thead><tr><th scope="col">Phase</th><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">Status</th></tr></thead><tbody>{sortedPayments.map((payment) => { const chip = paymentStatusChip[payment.status] ?? { label: payment.status.toLowerCase(), tone: "grey" }; return <tr key={payment.id}><td><strong>{phases.find((phase) => phase.id === payment.phaseId)?.name ?? "Application phase"}</strong></td><td>{payment.paidAt ? formatPaymentDate(payment.paidAt) : formatPaymentDate(payment.createdAt)}</td><td>{formatPaymentAmount(payment.amountCents, payment.currency)}</td><td><span className={`chip chip-${chip.tone}`}>{chip.label}</span></td></tr>; })}</tbody></table> : <p className="muted-line">No payments yet.</p>}
        </section>
      </div>
    </PortalLayout>
  );
}

function getInitials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function formatPaymentDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

function formatPaymentAmount(amountCents: number, currency: string) {
  return new Intl.NumberFormat("en-IE", { style: "currency", currency }).format(amountCents / 100);
}

