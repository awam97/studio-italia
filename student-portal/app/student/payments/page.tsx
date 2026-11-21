import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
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

  return (
    <PortalLayout role="student" name={name} initials={getInitials(name)} active="Payments" applications={overview?.applications} applicationId={overview?.application?.id}>
      <div className="portal-heading">
        <div>
          <span className="portal-date">NEXT APPLICATION PHASE</span>
          <h1>{awaitingPrice ? "Awaiting phase pricing" : currentPhase ? "Activate your next phase" : "Payment history"}</h1>
          <p>{awaitingPrice ? "Your advisor will confirm the phase price before checkout is available." : currentPhase ? "Review the scope and complete payment to begin the next phase." : "Your application has no payment currently required."}</p>
        </div>
        <span className="status-pill attention">{existingPayment?.status === "PROCESSING" ? "Payment processing" : awaitingPrice ? "Waiting for advisor" : currentPhase ? "Payment required" : "Up to date"}</span>
      </div>

      {currentPhase && awaitingPrice ? <EmptyStateCard eyebrow={`PHASE ${currentPhase.order}`} title={`${currentPhase.name} has no price yet`} description="Your advisor sets the price for each phase. You will be notified when this phase is ready to pay, or your advisor will move you forward directly." actionHref={`/student/messages?applicationId=${encodeURIComponent(currentPhase.applicationId)}`} actionLabel="Message advisor" /> : currentPhase ? (
        <div className="payment-layout">
          <article className="portal-card phase-details">
            <span className="phase-eyebrow">PHASE {currentPhase.order}</span>
            <h2>{currentPhase.name}</h2>
            <p>Personalized support from document check to appointment readiness.</p>
            <strong className="payment-amount">{amountLabel}</strong>
            {benefits.map(([title, description]) => <div className="benefit-row" key={title}><span>✓</span><div><strong>{title}</strong><small>{description}</small></div></div>)}
          </article>
          <section>
            <article className="portal-card order-summary">
              <h2>Order summary</h2>
              <div className="summary-line"><span>{currentPhase.name}</span><strong>{amountLabel}</strong></div>
              <div className="summary-line"><span>VAT</span><span>Included</span></div>
              <div className="summary-total"><span>Total due today</span><strong>{amountLabel}</strong></div>
              {awaitingPrice ? <p className="payment-feedback">Checkout will appear after your advisor confirms this phase price.</p> : existingPayment?.status === "PROCESSING" ? paymentMode === "stripe" ? <PaymentAction existingPaymentId={existingPayment.id} applicationId={currentPhase?.applicationId} mode="stripe" /> : localPaymentMode ? <PaymentAction existingPaymentId={existingPayment.id} applicationId={currentPhase?.applicationId} mode="local-test" /> : <p className="payment-feedback">Online payments are temporarily unavailable. Please contact your advisor.</p> : paymentsEnabled ? <PaymentAction applicationId={currentPhase?.applicationId} mode={paymentMode === "stripe" ? "stripe" : "local-test"} /> : <p className="payment-feedback">Online payments will be enabled when the payment provider is connected. Your advisor can continue preparing this phase meanwhile.</p>}
              {!awaitingPrice ? <small className="secure-note">{paymentMode === "stripe" ? "Secure checkout · Stripe" : localPaymentMode ? "Local test payment" : "Online checkout pending setup"}</small> : null}
            </article>
            <div className="activation-note"><strong>Activation rule</strong><p>When payment is confirmed, {currentPhase.name} will unlock automatically and your advisor will be notified.</p></div>
          </section>
        </div>
      ) : <EmptyStateCard eyebrow="PAYMENT STATUS" title="No payment required" description="Your current application phases are already paid or waiting for advisor action." />}

      {sortedPayments.length ? <section className="portal-card payment-history-card"><div className="card-heading"><div><span className="phase-eyebrow">TRANSACTION HISTORY</span><h2>Payment history</h2></div><span className="muted-label">{sortedPayments.length} record{sortedPayments.length === 1 ? "" : "s"}</span></div><div className="payment-history-list">{sortedPayments.map((payment) => <div className="payment-history-row" key={payment.id}><div><strong>{phases.find((phase) => phase.id === payment.phaseId)?.name ?? "Application phase"}</strong><small>{formatPaymentDate(payment.createdAt)} · {formatPaymentAmount(payment.amountCents, payment.currency)}</small></div><span className={`status-pill ${payment.status === "PAID" ? "" : "attention"}`}>{paymentStatusLabel(payment.status)}</span></div>)}</div></section> : null}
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

function paymentStatusLabel(status: string) {
  if (status === "PAID") return "Paid";
  if (status === "PROCESSING") return "Processing";
  return status.toLowerCase();
}
