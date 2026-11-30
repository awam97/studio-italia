// Scheduled scraping of official calls (see sources.ts) and the lookups the university pages use.
import { extractCalls, type ExtractedCalls } from "./extract";
import { fetchSource, RobotsBlockedError } from "./fetch";
import { getOfficialSource, OFFICIAL_SOURCES, type OfficialSource } from "./sources";
import { listStoredSources, saveStoredSource, type StoredSource } from "./store";
import snapshotFile from "../data/official-calls.json";

/**
 * Calls read by hand from the official pages (lib/data/official-calls.json), so students see data
 * before the scheduled scraper has run. Stored scraper data wins when it is at least as recent.
 */
type SnapshotEntry = { url: string; checkedAt: string; changedAt: string; data: ExtractedCalls };
const SNAPSHOT = (snapshotFile as unknown as { sources: Record<string, SnapshotEntry> }).sources;

function withSnapshot(id: string, row: StoredSource | undefined): StoredSource | undefined {
  const snap = SNAPSHOT[id];
  if (!snap) return row;
  const snapChanged = new Date(snap.changedAt);
  if (row?.data && row.data.calls.length && (row.changedAt?.getTime() ?? 0) >= snapChanged.getTime()) return row;
  return { ...(row ?? { id, url: snap.url, status: "OK" as const }), data: snap.data, changedAt: snapChanged, checkedAt: row?.checkedAt ?? new Date(snap.checkedAt) };
}

/** A source is checked again once this much time has passed. Unchanged pages cost one HTTP request and no AI call. */
const RECHECK_AFTER_MS = 6 * 24 * 60 * 60 * 1000;

export type RefreshResult = { id: string; outcome: "unchanged" | "updated" | "blocked" | "error"; detail?: string };

async function refreshOne(source: OfficialSource, previous: StoredSource | undefined, now: Date, force: boolean): Promise<RefreshResult> {
  try {
    const fetched = await fetchSource(source.url);
    if (!force && previous?.data && previous.contentHash === fetched.contentHash) {
      await saveStoredSource({ ...previous, url: source.url, status: "OK", error: undefined, checkedAt: now });
      return { id: source.id, outcome: "unchanged" };
    }
    const data = await extractCalls(source, fetched, now);
    await saveStoredSource({ id: source.id, url: source.url, status: "OK", contentHash: fetched.contentHash, checkedAt: now, changedAt: now, data });
    return { id: source.id, outcome: "updated", detail: `${data.calls.length} calls` };
  } catch (error) {
    const blocked = error instanceof RobotsBlockedError;
    const message = error instanceof Error ? error.message : String(error);
    // Keep the last good data: students still see it, with its older "last update" date.
    await saveStoredSource({ ...(previous ?? { id: source.id }), url: source.url, status: blocked ? "BLOCKED" : "ERROR", error: message.slice(0, 500), checkedAt: now });
    return { id: source.id, outcome: blocked ? "blocked" : "error", detail: message };
  }
}

/**
 * Checks the sources that are due, oldest first, until the time budget runs out.
 * `ids` limits the run to some sources; `force` re-reads them even when nothing changed.
 */
export async function refreshOfficialCalls({ ids, force = false, budgetMs = 240_000, now = new Date() }: { ids?: string[]; force?: boolean; budgetMs?: number; now?: Date } = {}) {
  const started = Date.now();
  const stored = new Map((await listStoredSources()).map((row) => [row.id, row]));
  const due = OFFICIAL_SOURCES
    .filter((source) => (ids ? ids.includes(source.id) : force || !stored.get(source.id)?.checkedAt || now.getTime() - stored.get(source.id)!.checkedAt!.getTime() >= RECHECK_AFTER_MS))
    .sort((a, b) => (stored.get(a.id)?.checkedAt?.getTime() ?? 0) - (stored.get(b.id)?.checkedAt?.getTime() ?? 0));
  const results: RefreshResult[] = [];
  for (const source of due) {
    // Leave room for one more page plus an extraction (about a minute and a half).
    if (Date.now() - started > budgetMs - 90_000 && results.length) break;
    results.push(await refreshOne(source, stored.get(source.id), now, force));
  }
  return { checked: results.length, remaining: due.length - results.length, results };
}

export type OfficialCallsView = { source: OfficialSource; checkedAt?: Date; changedAt?: Date; data: ExtractedCalls };

/** Scraped admissions and scholarship calls that apply to a university, with their dates. */
export async function getOfficialCalls(university: { name: string; region: string }) {
  const relevant = OFFICIAL_SOURCES.filter((source) => source.university === university.name || source.region === university.region || source.national);
  if (!relevant.length) return { admissions: [], scholarships: [] };
  let stored: StoredSource[] = [];
  try { stored = await listStoredSources(relevant.map((source) => source.id)); } catch { /* no database: the snapshot still shows */ }
  const byId = new Map(stored.map((row) => [row.id, row]));
  const views = relevant.flatMap((source): OfficialCallsView[] => {
    const row = withSnapshot(source.id, byId.get(source.id));
    return row?.data && row.data.calls.length ? [{ source, checkedAt: row.checkedAt, changedAt: row.changedAt, data: row.data }] : [];
  });
  // University-specific first, then regional, then national.
  const rank = (view: OfficialCallsView) => (view.source.university ? 0 : view.source.region ? 1 : 2);
  views.sort((a, b) => rank(a) - rank(b));
  return { admissions: views.filter((view) => view.source.kind === "ADMISSION"), scholarships: views.filter((view) => view.source.kind === "SCHOLARSHIP") };
}

/** Every source with its last status, for the IT admin page. */
export async function getOfficialSourceStatus() {
  const stored = new Map((await listStoredSources()).map((row) => [row.id, row]));
  return OFFICIAL_SOURCES.map((source) => {
    const row = withSnapshot(source.id, stored.get(source.id));
    return { source, status: row?.status ?? "PENDING", error: row?.error, checkedAt: row?.checkedAt, changedAt: row?.changedAt, calls: row?.data?.calls.length ?? 0, academicYear: row?.data?.academicYear ?? null };
  });
}

export { getOfficialSource, OFFICIAL_SOURCES };
