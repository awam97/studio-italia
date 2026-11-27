// Display helpers shared by the student overview, journey, payments and the advisor board.
// Labels are English; pass the page's translator (t) to get them in the visitor's language.
import { createTranslator, type Translate } from "./i18n/translate";

const english = createTranslator("en");
type PhaseLike = { id: string; name: string; order: number; status: string; priceCents: number };
type PaymentLike = { id: string; phaseId?: string | null; status: string; amountCents: number; createdAt?: string };

export const formatEuro = (cents: number, t?: Translate) => t && t.locale !== "en" ? t.number(cents / 100, { style: "currency", currency: "EUR" }) : new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(cents / 100);

export type PhasePaymentState = "paid" | "processing" | "unpaid" | "unpriced";

export function phasePaymentState(phase: PhaseLike, payments: PaymentLike[]): PhasePaymentState {
  const forPhase = payments.filter((payment) => payment.phaseId === phase.id);
  if (forPhase.some((payment) => payment.status === "PAID")) return "paid";
  if (forPhase.some((payment) => payment.status === "PROCESSING")) return "processing";
  if (phase.priceCents <= 0) return "unpriced";
  return "unpaid";
}

export function phasePriceLine(phase: PhaseLike, payments: PaymentLike[], t: Translate = english) {
  const state = phasePaymentState(phase, payments);
  if (state === "unpriced") return phase.status === "COMPLETED" ? t("Included") : t("Not priced yet");
  const price = formatEuro(payments.find((payment) => payment.phaseId === phase.id && payment.status !== "FAILED" && payment.status !== "REFUNDED")?.amountCents ?? phase.priceCents, t);
  if (state === "paid") return `${price} · ${t("Paid")}`;
  if (state === "processing") return `${price} · ${t("Processing")}`;
  return phase.status === "LOCKED" ? price : `${price} · ${t("Not paid")}`;
}

export function phaseStatusChip(status: string): { label: string; tone: "green" | "orange" | "grey" } {
  if (status === "COMPLETED") return { label: "Complete", tone: "green" };
  if (status === "CURRENT") return { label: "In progress", tone: "orange" };
  return { label: "Upcoming", tone: "grey" };
}

export const documentStatusChip: Record<string, { label: string; tone: "green" | "orange" | "blue" | "red" | "grey" }> = {
  REQUIRED: { label: "Required", tone: "orange" },
  PENDING_REVIEW: { label: "In review", tone: "blue" },
  APPROVED: { label: "Approved", tone: "green" },
  REJECTED: { label: "Needs changes", tone: "red" },
};

export const paymentStatusChip: Record<string, { label: string; tone: "green" | "orange" | "blue" | "red" | "grey" }> = {
  REQUIRES_PAYMENT: { label: "Requested", tone: "orange" },
  PROCESSING: { label: "Processing", tone: "blue" },
  PAID: { label: "Paid", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },
  REFUNDED: { label: "Refunded", tone: "grey" },
};

export function initialsOf(name: string) {
  return name.split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

export function greeting(date = new Date(), t: Translate = english) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/Rome" }).format(date));
  return hour < 12 ? t("Good morning") : hour < 18 ? t("Good afternoon") : t("Good evening");
}
