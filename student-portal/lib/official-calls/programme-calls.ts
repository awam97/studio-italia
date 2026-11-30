// Calls published for one programme (by its school or department), read by hand into lib/data/programme-calls.json.
// A programme's own call replaces its university's generic call for that level.
import type { ExtractedCalls } from "./extract";
import file from "../data/programme-calls.json";

export type ProgrammeCallEntry = { university: string; url: string; label?: string; checkedAt: string; changedAt: string; data: ExtractedCalls };
const PROGRAMMES = (file as unknown as { programmes: Record<string, ProgrammeCallEntry> }).programmes;

/** The call view for each programme of `university` that has its own call, keyed by programme id (same shape as a source view). */
export function getProgrammeCalls(university: string) {
  const views: Record<string, { source: { id: string; kind: "ADMISSION"; label: string; url: string }; checkedAt: string; changedAt: string } & ExtractedCalls> = {};
  for (const [id, entry] of Object.entries(PROGRAMMES)) {
    if (entry.university !== university || !entry.data.calls.length) continue;
    views[id] = { source: { id: `programme-${id}`, kind: "ADMISSION", label: entry.label ?? "Call for this programme", url: entry.url }, checkedAt: entry.checkedAt, changedAt: entry.changedAt, ...entry.data };
  }
  return views;
}
