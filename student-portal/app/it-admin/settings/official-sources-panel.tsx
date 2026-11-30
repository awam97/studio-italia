"use client";

import { useState } from "react";
import { useToast } from "../../components/toast-provider";
import { useT } from "../../components/i18n-provider";
import InfoTip from "../../components/info-tip";
import Icon from "../../components/portal-icon";

export type SourceRow = { id: string; label: string; scope: string; url: string; status: string; error?: string; checkedAt?: string; changedAt?: string; calls: number; academicYear: string | null };

const STATUS_CHIP: Record<string, string> = { OK: "chip-green", ERROR: "chip-red", BLOCKED: "chip-orange", PENDING: "chip-grey" };
const STATUS_LABEL = { OK: "Up to date", ERROR: "Error", BLOCKED: "Blocked by the site", PENDING: "Not read yet" } as const;

export default function OfficialSourcesPanel({ initial }: { initial: SourceRow[] }) {
  const t = useT();
  const { showToast } = useToast();
  const [rows, setRows] = useState(initial);
  const [running, setRunning] = useState<string | null>(null);
  const day = (value?: string) => (value ? t.date(value, { day: "numeric", month: "short", year: "numeric" }) : "–");

  async function reload() {
    const response = await fetch("/api/it-admin/official-calls", { cache: "no-store" });
    const body = (await response.json().catch(() => ({}))) as { sources?: Array<{ source: { id: string }; status: string; error?: string; checkedAt?: string; changedAt?: string; calls: number; academicYear: string | null }> };
    if (!body.sources) return;
    const byId = new Map(body.sources.map((item) => [item.source.id, item]));
    setRows((current) => current.map((row) => { const next = byId.get(row.id); return next ? { ...row, status: next.status, error: next.error, checkedAt: next.checkedAt, changedAt: next.changedAt, calls: next.calls, academicYear: next.academicYear } : row; }));
  }

  async function checkNow(id: string) {
    setRunning(id);
    try {
      const response = await fetch("/api/it-admin/official-calls", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const body = (await response.json().catch(() => ({}))) as { outcome?: string; detail?: string; error?: string };
      if (!response.ok || body.outcome === "error" || body.outcome === "blocked") showToast(body.detail ?? body.error ?? t("Could not read this page."), "error");
      else showToast(t("Page read again."));
      await reload();
    } catch {
      showToast(t("Could not read this page."), "error");
    } finally {
      setRunning(null);
    }
  }

  return <section className="portal-card">
    <h2 className="heading-with-tip quiet-title">{t("Official calls and scholarships")}<InfoTip label={t("How official data is collected")}><p>{t("Every day the portal checks the official pages below. When a page changes, it reads the page and its linked calls again and updates the deadlines, documents and conditions students see. Reading a page uses the Claude API (ANTHROPIC_API_KEY).")}</p></InfoTip></h2>
    <div className="programme-table-wrap official-sources-wrap"><table className="data-table official-sources-table">
      <thead><tr><th>{t("Page")}</th><th>{t("Status")}</th><th className="num">{t("Calls")}</th><th>{t("Academic year")}</th><th>{t("Last update")}</th><th>{t("Checked")}</th><th><span className="sr-only">{t("Actions")}</span></th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}>
        <td><a href={row.url} target="_blank" rel="noreferrer">{row.label} <Icon name="external" size={12} /></a><small className="muted-line">{row.scope}</small></td>
        <td><span className={`chip ${STATUS_CHIP[row.status] ?? "chip-grey"}`} title={row.error}>{t(STATUS_LABEL[row.status as keyof typeof STATUS_LABEL] ?? "Not read yet")}</span></td>
        <td className="num">{row.calls || "–"}</td>
        <td>{row.academicYear ?? "–"}</td>
        <td>{day(row.changedAt)}</td>
        <td>{day(row.checkedAt)}</td>
        <td><button type="button" className="secondary-button" disabled={running !== null} onClick={() => checkNow(row.id)}>{running === row.id ? t("Reading…") : t("Check now")}</button></td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}
