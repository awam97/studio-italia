import PortalLayout from "../../components/portal-layout";
import Icon from "../../components/portal-icon";
import { paymentStatusChip } from "../../../lib/phase-display";
import { getLocalUser, getStudentOverview, getStudentPayments } from "../../../lib/local-repository";
import { getPaymentMode } from "../../../lib/payments";
import { requireSession } from "../../../lib/session";
import PaymentAction from "./payment-action";
import { getTranslator } from "../../../lib/i18n/server";
import type { Translate } from "../../../lib/i18n/translate";

const benefits: [Parameters<Translate>[0], Parameters<Translate>[0]][] = [
  ["Eligibility and checklist review", "Advisor validates your visa pathway and requirements."],
  ["Document preparation support", "Guidance for forms, translations, and evidence."],
  ["Appointment preparation", "Final review before your consulate appointment."],
];

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const t = await getTranslator();
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [{ payments, phases }, user, overview] = await Promise.all([getStudentPayments(session.userId, applicationId), getLocalUser(session.userId), getStudentOverview(session.userId, applicationId)]);
  const name = user?.name ?? t("Student");
  const currentPhase = phases.find((phase) => phase.status === "CURRENT");
  const existingPayment = currentPhase ? payments.find((payment) => payment.phaseId === currentPhase.id && payment.status !== "FAILED" && payment.status !== "REFUNDED") : undefined;
  const amount = existingPayment?.amountCents ?? currentPhase?.priceCents ?? 0;
  const formattedAmount = formatPaymentAmount(t, amount, "EUR");
  const phaseName = currentPhase ? t.dynamic(currentPhase.name) : "";
  const paymentMode = getPaymentMode();
  const paymentsEnabled = process.env.NODE_ENV !== "production" || paymentMode === "stripe";
  const localPaymentMode = paymentsEnabled && paymentMode === "local-test";
  const awaitingPrice = Boolean(currentPhase && !existingPayment && currentPhase.priceCents <= 0);
  // The advisor has not shared this phase's price yet: no amount and no Pay button.
  const priceHidden = Boolean(awaitingPrice && currentPhase?.priceShared === false);
  const amountLabel = awaitingPrice ? t("To be confirmed") : formattedAmount;
  const sortedPayments = payments.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const paidCurrentPhase = currentPhase ? payments.some((payment) => payment.phaseId === currentPhase.id && payment.status === "PAID") : false;
  const stateChip = existingPayment?.status === "PROCESSING" ? { label: t("Processing"), tone: "blue" } : priceHidden ? { label: t("Awaiting your advisor"), tone: "grey" } : awaitingPrice ? { label: t("Awaiting phase pricing"), tone: "grey" } : currentPhase && !paidCurrentPhase ? { label: t("Payment required"), tone: "orange" } : { label: t("Up to date"), tone: "green" };
  const showCheckout = Boolean(currentPhase && !awaitingPrice && !paidCurrentPhase);

  return (
    <PortalLayout role="student" name={name} initials={getInitials(name)} active="Payments" applications={overview?.applications} applicationId={overview?.application?.id}>
      <div className="portal-heading"><h1>{t("Payments")}</h1></div>
      <div className="payments-layout">
        {currentPhase && showCheckout ? <section className="portal-card pay-card">
          <span className={`chip chip-${stateChip.tone}`}>{stateChip.label}</span>
          <h2>{t("Activate {phase}", { phase: phaseName })}</h2>
          <details className="disclosure">
            <summary>{t("What's included")}</summary>
            <ul className="pay-benefits">{benefits.map(([title, description]) => <li key={title}><span aria-hidden="true"><Icon name="check" size={14} strokeWidth={2.4} /></span><div><strong>{t(title)}</strong><small>{t(description)}</small></div></li>)}</ul>
            <p className="pay-rule">{t("{phase} opens as soon as the payment is confirmed, and your advisor is notified.", { phase: phaseName })}</p>
          </details>
          <dl className="pay-summary"><div className="pay-total"><dt>{t("Total due · VAT included")}</dt><dd>{amountLabel}</dd></div></dl>
          {existingPayment?.status === "PROCESSING" ? paymentMode === "stripe" ? <PaymentAction existingPaymentId={existingPayment.id} applicationId={currentPhase.applicationId} mode="stripe" amountLabel={amountLabel} /> : localPaymentMode ? <PaymentAction existingPaymentId={existingPayment.id} applicationId={currentPhase.applicationId} mode="local-test" amountLabel={amountLabel} /> : <p className="payment-feedback">{t("Online payments are temporarily unavailable. Please contact your advisor.")}</p> : paymentsEnabled ? <PaymentAction applicationId={currentPhase.applicationId} mode={paymentMode === "stripe" ? "stripe" : "local-test"} amountLabel={amountLabel} /> : <p className="payment-feedback"><span className="chip chip-grey">{t("Online checkout pending setup")}</span> {t("Your advisor will send payment details and can keep preparing this phase meanwhile.")}</p>}
          {paymentMode === "stripe" ? <small className="secure-note">{t("Secure checkout · Stripe")}</small> : null}
        </section> : <section className="portal-card pay-card pay-card-state">
          <span className={`chip chip-${stateChip.tone}`}>{stateChip.label}</span>
          <h2>{priceHidden ? t("{phase} price coming soon", { phase: phaseName }) : awaitingPrice && currentPhase ? t("{phase} has no price yet", { phase: phaseName }) : t("Nothing to pay right now")}</h2>
          <p className="muted-line">{priceHidden ? t("Your advisor shares the price once this phase is confirmed for you. You will be notified.") : awaitingPrice ? t("Your advisor sets the price for each phase. You will be notified when it is ready to pay, or your advisor will move you forward directly.") : currentPhase ? t("{phase} is paid. Your advisor is working on it.", { phase: phaseName }) : t("Your current phases are paid or waiting for your advisor.")}</p>
        </section>}
        <section className="portal-card payment-history-card">
          <h2 className="sr-only">{t("History")}</h2>
          {sortedPayments.length ? <table className="data-table"><thead><tr><th scope="col">{t("Phase")}</th><th scope="col">{t("Date")}</th><th scope="col">{t("Amount")}</th><th scope="col">{t("Status")}</th></tr></thead><tbody>{sortedPayments.map((payment) => { const chip = paymentStatusChip[payment.status] ?? { label: payment.status.toLowerCase(), tone: "grey" }; return <tr key={payment.id}><td><strong>{t.dynamic(phases.find((phase) => phase.id === payment.phaseId)?.name ?? "Application phase")}</strong></td><td>{formatPaymentDate(t, payment.paidAt ?? payment.createdAt)}</td><td>{formatPaymentAmount(t, payment.amountCents, payment.currency)}</td><td><span className={`chip chip-${chip.tone}`}>{t.dynamic(chip.label)}</span></td></tr>; })}</tbody></table> : <p className="muted-line">{t("No payments yet.")}</p>}
        </section>
      </div>
    </PortalLayout>
  );
}

function getInitials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function formatPaymentDate(t: Translate, value: string) {
  return t.date(value, { day: "2-digit", month: "short", year: "numeric" });
}

function formatPaymentAmount(t: Translate, amountCents: number, currency: string) {
  return t.locale === "en" ? new Intl.NumberFormat("en-IE", { style: "currency", currency }).format(amountCents / 100) : t.number(amountCents / 100, { style: "currency", currency });
}

