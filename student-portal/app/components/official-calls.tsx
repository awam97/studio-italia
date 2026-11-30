import type { ExtractedCall } from "../../lib/official-calls/extract";
import type { OfficialCallsView } from "../../lib/official-calls";
import type { Translate } from "../../lib/i18n/translate";
import Icon from "./portal-icon";

type Localised = { en: string; ar: string };
const DAY = 24 * 60 * 60 * 1000;
const LEVEL_LABELS = { BACHELOR: "Bachelor's", MASTER: "Master's", SINGLE_CYCLE: "Single-cycle", ANY: "" } as const;

function pick(text: Localised | null | undefined, t: Translate) {
  if (!text) return "";
  return t.locale === "ar" && text.ar ? text.ar : text.en;
}

function parseDay(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T23:59:59Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Open, upcoming or closed, from the call's windows. */
function callState(call: ExtractedCall, now: Date): "open" | "soon" | "closed" | null {
  const windows = call.deadlines.map((window) => ({ opens: parseDay(window.opens), closes: parseDay(window.closes) })).filter((window) => window.opens || window.closes);
  if (!windows.length) return null;
  if (windows.some((window) => (!window.opens || window.opens.getTime() - DAY < now.getTime()) && (!window.closes || window.closes >= now))) return "open";
  if (windows.some((window) => window.opens && window.opens > now)) return "soon";
  return "closed";
}

function CallCard({ call, view, t, now }: { call: ExtractedCall; view: OfficialCallsView; t: Translate; now: Date }) {
  const day = (value: Date) => t.date(value, { day: "numeric", month: "short", year: "numeric" });
  const state = callState(call, now);
  const year = call.academicYear ?? view.data.academicYear;
  const level = LEVEL_LABELS[call.level];
  return <article className="official-call">
    <header>
      <div>
        <h3>{pick(call.title, t)}</h3>
        {call.programme || call.applicants ? <p className="official-call-for">{[call.programme, pick(call.applicants, t)].filter(Boolean).join(" · ")}</p> : null}
      </div>
      <div className="official-call-chips">
        {level ? <span className="chip chip-grey">{t.dynamic(level)}</span> : null}
        {state === "open" ? <span className="chip chip-green">{t("Open now")}</span> : state === "soon" ? <span className="chip chip-blue">{t("Opens soon")}</span> : state === "closed" ? <span className="chip chip-grey">{t("Closed")}</span> : null}
      </div>
    </header>
    {call.deadlines.length ? <ul className="official-call-dates">{call.deadlines.map((window, index) => {
      const opens = parseDay(window.opens);
      const closes = parseDay(window.closes);
      return <li key={index}><span>{pick(window.label, t)}</span><strong>{opens && closes ? `${day(opens)} – ${day(closes)}` : closes ? t("by {date}", { date: day(closes) }) : opens ? t("from {date}", { date: day(opens) }) : "–"}</strong></li>;
    })}</ul> : null}
    {call.documents.length || call.conditions.length || call.fee ? <div className="accordion official-call-details">
      {call.conditions.length ? <details><summary>{t("Conditions to apply")} <small>{call.conditions.length}</small></summary><ul>{call.conditions.map((item, index) => <li key={index}>{pick(item, t)}</li>)}</ul></details> : null}
      {call.documents.length ? <details><summary>{t("Required documents")} <small>{call.documents.length}</small></summary><ul>{call.documents.map((item, index) => <li key={index}>{pick(item, t)}</li>)}</ul></details> : null}
      {call.fee ? <details><summary>{view.source.kind === "SCHOLARSHIP" ? t("Amount and benefits") : t("Application fee")}</summary><p>{pick(call.fee, t)}</p></details> : null}
    </div> : null}
    <footer className="official-call-meta">
      {year ? <span>{t("Academic year {year}", { year })}</span> : null}
      {view.changedAt ? <span>{t("Last update {date}", { date: day(view.changedAt) })}</span> : null}
      <a href={call.sourceUrl} target="_blank" rel="noreferrer">{t("Official call")} <Icon name="external" size={12} /></a>
    </footer>
  </article>;
}

export default function OfficialCalls({ views, t, emptyText }: { views: OfficialCallsView[]; t: Translate; emptyText: string }) {
  const now = new Date();
  if (!views.length) return <p className="profile-empty">{emptyText}</p>;
  return <div className="official-calls">
    {views.map((view) => <section key={view.source.id} className="official-source">
      <div className="official-source-head">
        <h3>{t.dynamic(view.source.label)}</h3>
        <small>{view.checkedAt ? t("Checked {date}", { date: t.date(view.checkedAt, { day: "numeric", month: "short", year: "numeric" }) }) : null}</small>
      </div>
      {view.data.summary ? <p className="official-source-summary">{pick(view.data.summary, t)}</p> : null}
      {view.data.calls.map((call, index) => <CallCard key={index} call={call} view={view} t={t} now={now} />)}
    </section>)}
    <p className="profile-note muted-line">{t("Collected automatically from the official pages. Always confirm dates and documents in the official call before applying.")}</p>
  </div>;
}
