export const STANDARD_APPLICATION_PHASES = [
  { order: 1, name: "Profile and eligibility" },
  { order: 2, name: "University selection" },
  { order: 3, name: "Document preparation" },
  { order: 4, name: "Visa application" },
] as const;

export type ApplicationPhaseStatus = "LOCKED" | "CURRENT" | "COMPLETED";

export function getStandardApplicationPhaseName(order: number) {
  return STANDARD_APPLICATION_PHASES.find((phase) => phase.order === order)?.name;
}
