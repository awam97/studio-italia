"use client";
import { useMemo, useState } from "react";
import type { Programme } from "../../lib/university-profiles";
import { admissionRoute } from "../../lib/admissions-guide";

const LEVEL_LABELS = { BACHELOR: "Bachelor's", MASTER: "Master's", SINGLE_CYCLE: "Single-cycle master's" } as const;
const LANGUAGE_LABELS = { IT: "Italian", EN: "English", "IT/EN": "Italian and English" } as const;
const ACCESS_LABELS = { OPEN: "Open access", TEST: "Entrance test", LIMITED: "Limited places" } as const;
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Filters = { query: string; level: string; language: string; access: string };

export default function ProgrammeExplorer({ programmes, universityType }: { programmes: Programme[]; universityType: string }) {
  const [filters, setFilters] = useState<Filters>({ query: "", level: "", language: "", access: "" });
  const [open, setOpen] = useState<string | null>(null);
  const set = (key: keyof Filters) => (event: { target: { value: string } }) => setFilters((current) => ({ ...current, [key]: event.target.value }));
  const visible = useMemo(() => {
    const term = normalize(filters.query.trim());
    return programmes.filter((programme) =>
      (!filters.level || programme.level === filters.level)
      && (!filters.language || (filters.language === "EN" ? programme.language !== "IT" : programme.language === "IT"))
      && (!filters.access || programme.access === filters.access)
      && (!term || normalize(`${programme.name} ${programme.nameEn ?? ""} ${programme.field} ${programme.classCode} ${programme.cities.join(" ")}`).includes(term)));
  }, [programmes, filters]);

  if (!programmes.length) return <p className="profile-empty">This school runs PhD and advanced programmes only, so it has no bachelor&apos;s or master&apos;s degrees on Universitaly.</p>;

  return <div className="programme-explorer">
    <div className="programme-filters">
      <label className="programme-search"><span>Search programmes</span><input type="search" value={filters.query} onChange={set("query")} placeholder="Name, subject, class or city…" /></label>
      <label><span>Level</span><select value={filters.level} onChange={set("level")}><option value="">All levels</option>{Object.entries(LEVEL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label><span>Language</span><select value={filters.language} onChange={set("language")}><option value="">Any language</option><option value="EN">Taught in English</option><option value="IT">Italian only</option></select></label>
      <label><span>Admission</span><select value={filters.access} onChange={set("access")}><option value="">Any admission</option>{Object.entries(ACCESS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    </div>
    <p className="programme-count" aria-live="polite">{visible.length === programmes.length ? `${programmes.length} programmes` : `${visible.length} of ${programmes.length} programmes`}</p>
    <ul className="programme-list">{visible.map((programme) => {
      const route = admissionRoute(programme, universityType);
      const expanded = open === programme.id;
      return <li key={programme.id} className={expanded ? "expanded" : ""}>
        <button type="button" className="programme-row" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : programme.id)}>
          <span className="programme-title"><strong>{programme.name}</strong>{programme.nameEn && <small>{programme.nameEn}</small>}</span>
          <span className="programme-tags">
            <span className={`programme-tag level-${programme.level.toLowerCase()}`}>{LEVEL_LABELS[programme.level]} · {programme.years} yrs</span>
            <span className={`programme-tag lang-${programme.language === "IT" ? "it" : "en"}`}>{LANGUAGE_LABELS[programme.language]}</span>
            <span className={`programme-tag access-${programme.access.toLowerCase()}`}>{route?.label ?? ACCESS_LABELS[programme.access]}</span>
            {programme.online && <span className="programme-tag">Online</span>}
          </span>
        </button>
        {expanded && <div className="programme-detail">
          <dl>
            <div><dt>Degree class</dt><dd>{programme.classCode} · {programme.field}</dd></div>
            <div><dt>Where</dt><dd>{programme.online ? "Online" : programme.cities.join(", ")}</dd></div>
            <div><dt>Admission</dt><dd>{ACCESS_LABELS[programme.access]}</dd></div>
          </dl>
          {route && <div className="programme-route"><strong>{route.label}</strong><p>{route.detail}</p><a href={route.source.url} target="_blank" rel="noreferrer">{route.source.label} ↗</a></div>}
          {programme.url && <a className="programme-link" href={programme.url} target="_blank" rel="noreferrer">Course website ↗</a>}
        </div>}
      </li>;
    })}</ul>
    {!visible.length && <p className="profile-empty">No programmes match these filters.</p>}
  </div>;
}
