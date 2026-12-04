// Why an application is archived. The advisor picks one when archiving; the code is stored on the
// application and in the audit log, so we can later count why students stop and follow up with them.
export const ARCHIVE_REASONS = [
  { code: "COST", label: "The phases cost too much" },
  { code: "CHANGED_PLANS", label: "Changed plans or postponed" },
  { code: "OTHER_COUNTRY", label: "Chose another country" },
  { code: "OTHER_AGENCY", label: "Going with another agency or alone" },
  { code: "NOT_ADMITTED", label: "Not admitted or no suitable programme" },
  { code: "VISA", label: "Visa or document problems" },
  { code: "NO_RESPONSE", label: "Stopped responding" },
  { code: "DUPLICATE", label: "Duplicate or test application" },
  { code: "OTHER", label: "Other reason" },
] as const;

export type ArchiveReasonCode = (typeof ARCHIVE_REASONS)[number]["code"];

export const ARCHIVE_NOTE_MAX = 500;

export function isArchiveReason(value: unknown): value is ArchiveReasonCode {
  return typeof value === "string" && ARCHIVE_REASONS.some((reason) => reason.code === value);
}

/** The English label for a reason code (translate it with t.dynamic). */
export function archiveReasonLabel(code: string | undefined | null) {
  return ARCHIVE_REASONS.find((reason) => reason.code === code)?.label;
}

/**
 * Reads { reason, note } from a request body. The reason is required when `requireReason` is set,
 * and a note is required for OTHER.
 */
export function parseArchiveReason(body: { reason?: unknown; note?: unknown } | null, requireReason: boolean): { reason?: ArchiveReasonCode; note?: string } | { error: string } {
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, ARCHIVE_NOTE_MAX) : "";
  if (body?.reason === undefined || body.reason === null || body.reason === "") {
    return requireReason ? { error: "Choose why the application is being archived" } : { note: note || undefined };
  }
  if (!isArchiveReason(body.reason)) return { error: "Choose why the application is being archived" };
  if (body.reason === "OTHER" && !note) return { error: "Add a short note about the reason" };
  return { reason: body.reason, note: note || undefined };
}

/** The reason code saved in an APPLICATION_ARCHIVED audit entry's metadata, if any. */
export function archiveReasonFromMetadata(metadata: string | null | undefined): string | undefined {
  if (!metadata) return undefined;
  try {
    const parsed = JSON.parse(metadata) as { reason?: unknown };
    return isArchiveReason(parsed.reason) ? parsed.reason : undefined;
  } catch {
    return undefined;
  }
}
