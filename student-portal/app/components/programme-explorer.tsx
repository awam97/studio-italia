"use client";
import { useEffect, useMemo, useState } from "react";
import Icon from "./portal-icon";
import CategoryIcon from "./programme-category";
import InfoTip from "./info-tip";
import { useToast } from "./toast-provider";
import type { Programme } from "../../lib/university-profiles";
import { admissionRoute, beforeYouApply } from "../../lib/admissions-guide";
import { useT } from "./i18n-provider";

const LEVEL_LABELS = { BACHELOR: "Bachelor's", MASTER: "Master's", SINGLE_CYCLE: "Single-cycle master's" } as const;
const LEVEL_SHORT = { BACHELOR: "Bachelor's", MASTER: "Master's", SINGLE_CYCLE: "Single-cycle" } as const;
const LANGUAGE_LABELS = { IT: "Italian", EN: "English", "IT/EN": "Italian and English" } as const;
const ACCESS_LABELS = { OPEN: "Open access", TEST: "Entrance test", LIMITED: "Limited places" } as const;
const STUDY_TYPE_FOR_LEVEL = { BACHELOR: "BACHELOR", MASTER: "MASTER", SINGLE_CYCLE: "MASTER" } as const;
const PAGE_SIZE = 20;
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Filters = { query: string; level: string; english: boolean; access: string };

export default function ProgrammeExplorer({ programmes, universityType, universityName, initialProgrammeId, applyBase }: { programmes: Programme[]; universityType: string; universityName: string; initialProgrammeId?: string; applyBase?: string }) {
  const { showToast } = useToast();
  const t = useT();
  const [filters, setFilters] = useState<Filters>({ query: "", level: "", english: false, access: "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(initialProgrammeId && programmes.some((programme) => programme.id === initialProgrammeId) ? initialProgrammeId : null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const update = (next: Partial<Filters>) => { setFilters((current) => ({ ...current, ...next })); setPage(1); };
  const visible = useMemo(() => {
    const term = normalize(filters.query.trim());
    return programmes.filter((programme) =>
      (!filters.level || programme.level === filters.level)
      && (!filters.english || programme.language !== "IT")
      && (!filters.access || programme.access === filters.access)
      && (!term || normalize(`${programme.name} ${programme.nameEn ?? ""} ${programme.field} ${programme.classCode} ${programme.cities.join(" ")}`).includes(term)));
  }, [programmes, filters]);
  const levelCount = (level: string) => programmes.filter((programme) => programme.level === level).length;
  const english = programmes.filter((programme) => programme.language !== "IT").length;
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const openIndex = visible.findIndex((programme) => programme.id === open);
  const openProgramme = programmes.find((programme) => programme.id === open);
  const openRoute = openProgramme ? admissionRoute(openProgramme, universityType) : undefined;
  const step = (delta: number) => { const next = visible[openIndex + delta]; if (next) { setOpen(next.id); setPage(Math.floor((openIndex + delta) / PAGE_SIZE) + 1); } };
  const copyLink = async (programme: Programme) => {
    const url = `${window.location.origin}${window.location.pathname}?programme=${encodeURIComponent(programme.id)}`;
    try { await navigator.clipboard.writeText(url); showToast(t("Link copied.")); } catch { showToast(t("Could not copy the link."), "error"); }
  };
  const applyHref = (programme: Programme) => applyBase ? `${applyBase}?${new URLSearchParams({ university: universityName, studyType: STUDY_TYPE_FOR_LEVEL[programme.level], programmeId: programme.id, title: t("{programme} at {university}", { programme: programme.name, university: universityName }).slice(0, 120) }).toString()}` : null;

  if (!programmes.length) return <p className="profile-empty">{t("This school runs PhD and advanced programmes only, so it has no bachelor's or master's degrees on Universitaly.")}</p>;

  return <div className="programme-explorer">
    <div className="programme-toolbar">
      <label className="programme-search"><Icon name="search" size={16} /><span className="visually-hidden">{t("Search programmes")}</span><input type="search" value={filters.query} onChange={(event) => update({ query: event.target.value })} placeholder={t("Name, subject, class or city")} /></label>
      <div className="segmented level-filter swipe-row" role="group" aria-label={t("Level")}>
        <button type="button" aria-pressed={!filters.level} onClick={() => update({ level: "" })}>{t("All")} <small>{programmes.length}</small></button>
        {(Object.keys(LEVEL_SHORT) as (keyof typeof LEVEL_SHORT)[]).filter((level) => levelCount(level)).map((level) => <button type="button" key={level} aria-pressed={filters.level === level} onClick={() => update({ level })}>{t(LEVEL_SHORT[level])} <small>{levelCount(level)}</small></button>)}
      </div>
      {english ? <button type="button" className="toggle-chip" aria-pressed={filters.english} onClick={() => update({ english: !filters.english })}><Icon name="globe" size={14} />{t("Taught in English")}</button> : null}
      <label className="finder-select"><span className="visually-hidden">{t("Admission")}</span><select value={filters.access} onChange={(event) => update({ access: event.target.value })}><option value="">{t("Any admission")}</option>{Object.entries(ACCESS_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select><Icon name="chevronDown" size={16} /></label>
      <InfoTip label={t("About this data")} align="right"><p>{t("Source: Universitaly course catalogue (MUR), 2026/27 offer. Campus towns: MUR USTAT course offer 2025/26.")}</p></InfoTip>
    </div>
    <p className="programme-count" aria-live="polite">{visible.length === programmes.length ? t("{count} programmes", { count: programmes.length }) : t("{done} of {total} programmes", { done: visible.length, total: programmes.length })}</p>
    {visible.length ? <div className="programme-table-wrap">
      <table className="data-table programme-table">
        <thead><tr><th scope="col">{t("Programme")}</th><th scope="col">{t("Level")}</th><th scope="col">{t("Language")}</th><th scope="col">{t("Admission")}</th><th scope="col">{t("City")}</th><th scope="col"><span className="visually-hidden">{t("Open")}</span></th></tr></thead>
        <tbody>{shown.map((programme) => {
          const route = admissionRoute(programme, universityType);
          return <tr key={programme.id} className={open === programme.id ? "is-open" : ""} onClick={() => setOpen(programme.id)}>
            <td><button type="button" className="programme-name" onClick={(event) => { event.stopPropagation(); setOpen(programme.id); }} aria-haspopup="dialog"><CategoryIcon classCode={programme.classCode} /><span className="programme-text"><strong>{programme.name}</strong>{programme.nameEn && programme.nameEn !== programme.name ? <small>{programme.nameEn}</small> : null}<small className="programme-meta">{t(LEVEL_SHORT[programme.level])} · {t("{count} yrs", { count: programme.years })} · {programme.online ? t("Online") : programme.cities.join(t("list separator"))}</small></span></button></td>
            <td className="programme-level">{t(LEVEL_SHORT[programme.level])} · {t("{count} yrs", { count: programme.years })}</td>
            <td>{programme.language === "IT" ? <span className="muted-line">{t("Italian")}</span> : <span className="chip chip-blue">{programme.language === "EN" ? t("English") : t("IT + EN")}</span>}</td>
            <td><span className={`chip ${programme.access === "OPEN" ? "chip-green" : "chip-orange"}`}>{route ? t.dynamic(route.label) : t(ACCESS_LABELS[programme.access])}</span></td>
            <td className="programme-city">{programme.online ? t("Online") : programme.cities.join(t("list separator"))}</td>
            <td><Icon name="chevronRight" size={16} /></td>
          </tr>;
        })}</tbody>
      </table>
    </div> : <p className="profile-empty">{t("No programmes match these filters.")}</p>}
    {pages > 1 ? <nav className="pager" aria-label={t("Pages")}>
      <span>{t("{from}–{to} of {total}", { from: (current - 1) * PAGE_SIZE + 1, to: Math.min(current * PAGE_SIZE, visible.length), total: visible.length })}</span>
      <span className="pager-links">
        <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} aria-label={t("Previous page")}><Icon name="chevronLeft" size={16} /></button>
        <span className="pager-current">{t("Page {page} of {pages}", { page: current, pages })}</span>
        <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} aria-label={t("Next page")}><Icon name="chevronRight" size={16} /></button>
      </span>
    </nav> : null}
    {openProgramme ? <>
      <div className="side-panel-backdrop" onClick={() => setOpen(null)} aria-hidden="true" />
      <aside className="side-panel programme-panel" role="dialog" aria-modal="true" aria-labelledby="programme-panel-title">
        <span className="sheet-handle" aria-hidden="true" />
        <div className="side-panel-header"><CategoryIcon classCode={openProgramme.classCode} size={44} /><div className="programme-panel-title"><span className="eyebrow">{t(LEVEL_LABELS[openProgramme.level])} · {t("{count} years", { count: openProgramme.years })} · {openProgramme.classCode}</span><h2 id="programme-panel-title">{openProgramme.name}</h2>{openProgramme.nameEn && openProgramme.nameEn !== openProgramme.name ? <p className="muted-line small">{openProgramme.nameEn}</p> : null}<p className="muted-line small">{universityName}</p></div><button className="icon-button" type="button" aria-label={t("Close")} onClick={() => setOpen(null)} autoFocus><Icon name="close" /></button></div>
        <div className="side-panel-body programme-detail">
          <dl>
            <div><dt>{t("Language")}</dt><dd>{t(LANGUAGE_LABELS[openProgramme.language])}</dd></div>
            <div><dt>{t("Where")}</dt><dd>{openProgramme.online ? t("Online") : openProgramme.cities.join(t("list separator"))}</dd></div>
            <div><dt>{t("Length")}</dt><dd>{t("{count} years", { count: openProgramme.years })} · {t("{count} ECTS", { count: openProgramme.years * 60 })}</dd></div>
            <div><dt>{t("Degree class")}</dt><dd>{openProgramme.classCode} · {openProgramme.field}</dd></div>
          </dl>
          <div className="programme-route">
            <div className="programme-route-head"><span className={`chip ${openProgramme.access === "OPEN" ? "chip-green" : "chip-orange"}`}>{openRoute ? t.dynamic(openRoute.label) : t(ACCESS_LABELS[openProgramme.access])}</span><strong>{t("How to get in")}</strong></div>
            <p>{openRoute ? t.dynamic(openRoute.detail) : t("No selective entrance test. The course's admission call lists the entry requirements and deadlines.")}</p>
            {openRoute ? <a href={openRoute.source.url} target="_blank" rel="noreferrer">{t.dynamic(openRoute.source.label)} <Icon name="external" size={12} /></a> : null}
          </div>
          <div className="before-apply">
            <span className="lab">{t("Before you apply")}</span>
            <ul>{beforeYouApply(openProgramme.language).map((item) => <li key={item.text}><Icon name="check" size={16} strokeWidth={2} />{t.dynamic(item.text)}</li>)}</ul>
          </div>
        </div>
        <div className="side-panel-footer programme-actions">
          {applyHref(openProgramme) ? <a className="primary-button" href={applyHref(openProgramme)!}><Icon name="plus" size={16} />{t("Apply to this programme")}</a> : null}
          <div className="programme-actions-row">
            {openProgramme.url ? <a className="secondary-button" href={openProgramme.url} target="_blank" rel="noreferrer">{t("Course website")} <Icon name="external" size={14} /></a> : null}
            <button type="button" className="secondary-button" onClick={() => copyLink(openProgramme)}><Icon name="link" size={16} />{t("Copy link")}</button>
          </div>
          {openIndex >= 0 ? <div className="programme-step"><button type="button" className="text-button" disabled={openIndex === 0} onClick={() => step(-1)}><Icon name="chevronLeft" size={14} />{t("Previous")}</button><span>{t("{done} of {total}", { done: openIndex + 1, total: visible.length })}</span><button type="button" className="text-button" disabled={openIndex === visible.length - 1} onClick={() => step(1)}>{t("Next")}<Icon name="chevronRight" size={14} /></button></div> : null}
        </div>
      </aside>
    </> : null}
  </div>;
}
