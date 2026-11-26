"use client";
import { useEffect, useMemo, useState } from "react";
import Icon from "./portal-icon";
import type { Programme } from "../../lib/university-profiles";
import { admissionRoute } from "../../lib/admissions-guide";

const LEVEL_LABELS = { BACHELOR: "Bachelor's", MASTER: "Master's", SINGLE_CYCLE: "Single-cycle master's" } as const;
const LEVEL_SHORT = { BACHELOR: "Bachelor", MASTER: "Master", SINGLE_CYCLE: "Single-cycle" } as const;
const LANGUAGE_LABELS = { IT: "Italian", EN: "English", "IT/EN": "Italian and English" } as const;
const ACCESS_LABELS = { OPEN: "Open access", TEST: "Entrance test", LIMITED: "Limited places" } as const;
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Filters = { query: string; level: string; language: string; access: string };

export default function ProgrammeExplorer({ programmes, universityType, initialProgrammeId }: { programmes: Programme[]; universityType: string; initialProgrammeId?: string }) {
  const [filters, setFilters] = useState<Filters>({ query: "", level: "", language: "", access: "" });
  const [open, setOpen] = useState<string | null>(initialProgrammeId && programmes.some((programme) => programme.id === initialProgrammeId) ? initialProgrammeId : null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const set = (key: keyof Filters) => (event: { target: { value: string } }) => setFilters((current) => ({ ...current, [key]: event.target.value }));
  const visible = useMemo(() => {
    const term = normalize(filters.query.trim());
    return programmes.filter((programme) =>
      (!filters.level || programme.level === filters.level)
      && (!filters.language || (filters.language === "EN" ? programme.language !== "IT" : programme.language === "IT"))
      && (!filters.access || programme.access === filters.access)
      && (!term || normalize(`${programme.name} ${programme.nameEn ?? ""} ${programme.field} ${programme.classCode} ${programme.cities.join(" ")}`).includes(term)));
  }, [programmes, filters]);

  const openProgramme = programmes.find((programme) => programme.id === open);
  const openRoute = openProgramme ? admissionRoute(openProgramme, universityType) : undefined;

  if (!programmes.length) return <p className="profile-empty">This school runs PhD and advanced programmes only, so it has no bachelor&apos;s or master&apos;s degrees on Universitaly.</p>;

  return <div className="programme-explorer">
    <div className="programme-filters">
      <label className="programme-search"><span>Search programmes</span><input type="search" value={filters.query} onChange={set("query")} placeholder="Name, subject, class or city…" /></label>
      <label><span>Level</span><select value={filters.level} onChange={set("level")}><option value="">All levels</option>{Object.entries(LEVEL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label><span>Language</span><select value={filters.language} onChange={set("language")}><option value="">Any language</option><option value="EN">Taught in English</option><option value="IT">Italian only</option></select></label>
      <label><span>Admission</span><select value={filters.access} onChange={set("access")}><option value="">Any admission</option>{Object.entries(ACCESS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    </div>
    <p className="programme-count" aria-live="polite">{visible.length === programmes.length ? `${programmes.length} programmes` : `${visible.length} of ${programmes.length} programmes`}</p>
    <div className="programme-table-wrap">
      <table className="data-table programme-table">
        <thead><tr><th scope="col">Programme</th><th scope="col">Level</th><th scope="col">Language</th><th scope="col">Admission route</th><th scope="col">City</th><th scope="col"><span className="visually-hidden">Open</span></th></tr></thead>
        <tbody>{visible.map((programme) => {
          const route = admissionRoute(programme, universityType);
          return <tr key={programme.id} className={open === programme.id ? "is-open" : ""} onClick={() => setOpen(programme.id)}>
            <td><button type="button" className="programme-name" onClick={(event) => { event.stopPropagation(); setOpen(programme.id); }} aria-haspopup="dialog"><strong>{programme.name}</strong>{programme.nameEn && programme.nameEn !== programme.name ? <small>{programme.nameEn}</small> : null}</button></td>
            <td><span className="chip chip-grey">{LEVEL_SHORT[programme.level]} · {programme.years} yrs</span></td>
            <td>{programme.language === "IT" ? "Italian" : <span className="chip chip-blue">{programme.language === "EN" ? "English" : "IT + EN"}</span>}</td>
            <td>{route?.label ?? ACCESS_LABELS[programme.access]}</td>
            <td>{programme.online ? "Online" : programme.cities.join(", ")}</td>
            <td><Icon name="chevronRight" size={16} /></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {!visible.length && <p className="profile-empty">No programmes match these filters.</p>}
    {openProgramme ? <>
      <div className="side-panel-backdrop" onClick={() => setOpen(null)} aria-hidden="true" />
      <aside className="side-panel" role="dialog" aria-modal="true" aria-labelledby="programme-panel-title">
        <div className="side-panel-header"><div><span className="eyebrow">{LEVEL_LABELS[openProgramme.level]} · {openProgramme.years} years</span><h2 id="programme-panel-title">{openProgramme.name}</h2>{openProgramme.nameEn && openProgramme.nameEn !== openProgramme.name ? <p className="muted-line small">{openProgramme.nameEn}</p> : null}</div><button className="icon-button" type="button" aria-label="Close" onClick={() => setOpen(null)} autoFocus><Icon name="close" /></button></div>
        <div className="side-panel-body programme-detail">
          <dl>
            <div><dt>Language</dt><dd>{LANGUAGE_LABELS[openProgramme.language]}</dd></div>
            <div><dt>Where</dt><dd>{openProgramme.online ? "Online" : openProgramme.cities.join(", ")}</dd></div>
            <div><dt>Degree class</dt><dd>{openProgramme.classCode} · {openProgramme.field}</dd></div>
            <div><dt>Admission</dt><dd>{ACCESS_LABELS[openProgramme.access]}</dd></div>
          </dl>
          {openRoute && <div className="programme-route"><strong>{openRoute.label}</strong><p>{openRoute.detail}</p><a href={openRoute.source.url} target="_blank" rel="noreferrer">{openRoute.source.label} <Icon name="external" size={12} /></a></div>}
          {openProgramme.url && <a className="secondary-button" href={openProgramme.url} target="_blank" rel="noreferrer">Course website <Icon name="external" size={14} /></a>}
        </div>
      </aside>
    </> : null}
  </div>;
}
