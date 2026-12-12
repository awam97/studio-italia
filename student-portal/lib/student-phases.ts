import type { ApplicationPhaseStatus } from "./application-phases";

/**
 * Each student's application has its own list of phases and prices. The advisor's template
 * (Phases and pricing) is only copied when the application is created; after that the advisor
 * edits this student's own list on the student page. These rules keep payment history safe.
 */

export const MAX_STUDENT_PHASES = 20;
export const MAX_PHASE_NAME_LENGTH = 80;
const MAX_PRICE_CENTS = 10_000_000;
const LIVE_PAYMENT = ["REQUIRES_PAYMENT", "PROCESSING", "PAID"];

export type ExistingStudentPhase = { id: string; name: string; order: number; status: ApplicationPhaseStatus; priceCents: number; priceShared: boolean; paymentStatuses: string[] };
export type StudentPhaseEdit = { id?: string; name: string; priceCents: number };
export type StudentPhaseEditError = "INVALID_PHASES" | "UNKNOWN_PHASE" | "CANNOT_REMOVE" | "FIXED_ORDER" | "LOCKED_PHASE" | "SHARED_PRICE";

/** What the editor may change on a phase. */
export function studentPhaseRules(phase: Pick<ExistingStudentPhase, "status" | "priceShared" | "paymentStatuses">) {
  const hasLivePayment = phase.paymentStatuses.some((status) => LIVE_PAYMENT.includes(status));
  const frozen = phase.status === "COMPLETED" || hasLivePayment;
  return {
    /** Completed or paid phases keep their name and price. */
    canRename: !frozen,
    /** A shared price changes only through "Change price", which tells the student. */
    canReprice: !frozen && !phase.priceShared,
    /** Completed phases and the current phase stay where they are, at the top. */
    canMove: phase.status === "LOCKED",
    /** Only upcoming phases with no payment record at all can go. */
    canRemove: phase.status === "LOCKED" && phase.paymentStatuses.length === 0,
  };
}

export type StudentPhasePlan = {
  /** Existing phases that stay, in their new order. */
  keep: Array<{ id: string; order: number; name: string; priceCents: number; status: ApplicationPhaseStatus }>;
  create: Array<{ order: number; name: string; priceCents: number; status: ApplicationPhaseStatus }>;
  remove: string[];
  changed: boolean;
};

export function planStudentPhases(existing: ExistingStudentPhase[], edits: StudentPhaseEdit[]): StudentPhasePlan | { error: StudentPhaseEditError } {
  if (!Array.isArray(edits) || !edits.length || edits.length > MAX_STUDENT_PHASES) return { error: "INVALID_PHASES" };
  const clean: StudentPhaseEdit[] = [];
  for (const edit of edits) {
    if (!edit || typeof edit !== "object" || typeof edit.name !== "string" || (edit.id !== undefined && typeof edit.id !== "string")) return { error: "INVALID_PHASES" };
    const name = edit.name.trim().replace(/\s+/g, " ");
    if (!name || name.length > MAX_PHASE_NAME_LENGTH) return { error: "INVALID_PHASES" };
    if (!Number.isInteger(edit.priceCents) || edit.priceCents < 0 || edit.priceCents > MAX_PRICE_CENTS) return { error: "INVALID_PHASES" };
    clean.push({ id: edit.id, name, priceCents: edit.priceCents });
  }
  const byId = new Map(existing.map((phase) => [phase.id, phase]));
  const seen = new Set<string>();
  for (const edit of clean) {
    if (!edit.id) continue;
    if (!byId.has(edit.id) || seen.has(edit.id)) return { error: "UNKNOWN_PHASE" };
    seen.add(edit.id);
  }
  const removed = existing.filter((phase) => !seen.has(phase.id));
  if (removed.some((phase) => !studentPhaseRules(phase).canRemove)) return { error: "CANNOT_REMOVE" };

  // Completed phases and the current one open the list, in their existing order.
  const fixed = existing.filter((phase) => phase.status !== "LOCKED").sort((a, b) => a.order - b.order);
  if (fixed.some((phase, index) => clean[index]?.id !== phase.id)) return { error: "FIXED_ORDER" };

  for (const edit of clean) {
    const phase = edit.id ? byId.get(edit.id) : undefined;
    if (!phase) continue;
    const rules = studentPhaseRules(phase);
    if (!rules.canRename && edit.name !== phase.name) return { error: "LOCKED_PHASE" };
    if (edit.priceCents !== phase.priceCents && !rules.canReprice) return { error: phase.priceShared && rules.canRename ? "SHARED_PRICE" : "LOCKED_PHASE" };
  }

  const hasCurrent = existing.some((phase) => phase.status === "CURRENT" && seen.has(phase.id));
  let promoted = false;
  const keep: StudentPhasePlan["keep"] = [];
  const create: StudentPhasePlan["create"] = [];
  clean.forEach((edit, index) => {
    const order = index + 1;
    const original = edit.id ? byId.get(edit.id) : undefined;
    let status: ApplicationPhaseStatus = original?.status ?? "LOCKED";
    // If every phase was completed and a new one is added, the new step becomes the current one.
    if (!hasCurrent && !promoted && status === "LOCKED") { status = "CURRENT"; promoted = true; }
    if (original) keep.push({ id: original.id, order, name: edit.name, priceCents: edit.priceCents, status });
    else create.push({ order, name: edit.name, priceCents: edit.priceCents, status });
  });
  const changed = Boolean(create.length || removed.length || keep.some((phase) => {
    const original = byId.get(phase.id)!;
    return original.order !== phase.order || original.name !== phase.name || original.priceCents !== phase.priceCents || original.status !== phase.status;
  }));
  return { keep, create, remove: removed.map((phase) => phase.id), changed };
}
