"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import Icon from "./portal-icon";
import CategoryIcon from "./programme-category";
import InfoTip from "./info-tip";
import { ModalButton } from "./compact-ui";
import type { ProgrammeFilters, ProgrammeMatch } from "../../lib/university-profiles";
import { useT } from "./i18n-provider";

const LEVELS = { BACHELOR: "Bachelor's", MASTER: "Master's", SINGLE_CYCLE: "Single-cycle" } as const;
const LANGUAGES = { EN: "Taught in English", IT: "Italian only" } as const;
const ACCESS = { OPEN: "Open access", TEST: "Entrance test", LIMITED: "Limited places" } as const;
const TYPES = { PUBLIC: "Public", PRIVATE: "Private", ONLINE: "Online" } as const;
type Key = Exclude<keyof ProgrammeFilters, "q">;

type Result = { total: number; page: number; pages: number; pageSize: number; items: ProgrammeMatch[] };

export default function ProgrammeFinder({ base, filters, result, regionOptions }: { base: string; filters: ProgrammeFilters; result: Result; regionOptions: { value: string; label: string }[] }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q ?? "");
  const first = useRef(true);

  const hrefFor = (next: ProgrammeFilters, page = 1) => {
    const params = new URLSearchParams({ view: "programmes" });
    for (const [key, value] of Object.entries(next)) if (value) params.set(key, value);
    if (page > 1) params.set("page", String(page));
    return `${pathname}?${params.toString()}`;
  };
  const go = (next: ProgrammeFilters) => startTransition(() => router.replace(hrefFor(next), { scroll: false }));
  const set = (key: Key, value: string) => go({ ...filters, q: query.trim() || undefined, [key]: value || undefined });

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const timer = window.setTimeout(() => go({ ...filters, q: query.trim() || undefined }), 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const translated = (values: Record<string, string>) => Object.fromEntries(Object.entries(values).map(([value, label]) => [value, t.dynamic(label)]));
  const options: Record<Key, { label: string; values: Record<string, string> }> = {
    level: { label: t("Level"), values: translated(LEVELS) },
    language: { label: t("Language"), values: translated(LANGUAGES) },
    access: { label: t("Admission"), values: translated(ACCESS) },
    region: { label: t("Region"), values: Object.fromEntries(regionOptions.map((option) => [option.value, option.label])) },
    type: { label: t("Type"), values: translated(TYPES) },
  };
  const selects = (idPrefix: string) => (Object.keys(options) as Key[]).map((key) => <label key={key} className={`finder-select ${filters[key] ? "is-set" : ""}`}>
    <span className="visually-hidden">{options[key].label}</span>
    <select id={`${idPrefix}-${key}`} value={filters[key] ?? ""} onChange={(event) => set(key, event.target.value)}>
      <option value="">{key === "language" ? t("Any language") : key === "access" ? t("Any admission") : key === "level" ? t("All levels") : key === "region" ? t("All regions") : t("All types")}</option>
      {Object.entries(options[key].values).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select><Icon name="chevronDown" size={16} />
  </label>);
  const active = (Object.keys(options) as Key[]).filter((key) => filters[key] && options[key].values[filters[key]!]);
  const from = result.total ? (result.page - 1) * result.pageSize + 1 : 0;
  const to = Math.min(result.page * result.pageSize, result.total);

  return <div className={`programme-finder ${pending ? "is-loading" : ""}`}>
    <div className="finder-toolbar">
      <label className="destinations-search"><Icon name="search" size={18} /><span className="visually-hidden">{t("Search programmes")}</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Programme, subject, university or city")} /></label>
      <div className="finder-filters">{selects("finder")}</div>
      <span className="finder-filters-button"><ModalButton label={<>{t("Filters")}{active.length ? <span className="count">{active.length}</span> : null}</>} title={t("Filter programmes")} icon="filter"><div className="finder-sheet">{selects("finder-sheet")}</div></ModalButton></span>
    </div>
    {active.length ? <div className="finder-active swipe-row">{active.map((key) => <button type="button" key={key} onClick={() => set(key, "")} aria-label={t("Remove filter {name}", { name: options[key].values[filters[key]!] })}>{options[key].values[filters[key]!]}<Icon name="close" size={14} /></button>)}<button type="button" className="text-button" onClick={() => { setQuery(""); go({}); }}>{t("Clear all")}</button></div> : null}
    <section className="portal-card finder-results">
      <div className="finder-results-head">
        <p><strong>{result.total === 1 ? t("1 programme") : t("{count} programmes", { count: t.number(result.total) })}</strong>{filters.q ? <span className="muted-line"> {t("for “{query}”", { query: filters.q })}</span> : null}</p>
        <InfoTip label={t("About this data")} align="right"><p>{t("Bachelor's, master's and single-cycle degrees from the Universitaly course catalogue (MUR), 2026/27 offer. Open a programme to see its admission route.")}</p></InfoTip>
      </div>
      {result.items.length ? <div className="programme-table-wrap">
        <table className="data-table programme-table finder-table">
          <thead><tr><th scope="col">{t("Programme · University")}</th><th scope="col">{t("City")}</th><th scope="col">{t("Level")}</th><th scope="col">{t("Language")}</th><th scope="col">{t("Admission")}</th><th scope="col"><span className="visually-hidden">{t("Open")}</span></th></tr></thead>
          <tbody>{result.items.map(({ programme, university, slug }) => <tr key={`${slug}-${programme.id}`}>
            <td><Link className="programme-name" href={`${base}/${slug}?programme=${encodeURIComponent(programme.id)}`}><CategoryIcon classCode={programme.classCode} /><span className="programme-text"><strong>{programme.name}</strong><small>{university}</small><small className="programme-meta">{t(LEVELS[programme.level])} · {t("{count} yrs", { count: programme.years })} · {programme.online ? t("Online") : programme.cities.join(t("list separator"))}</small></span></Link></td>
            <td className="programme-city">{programme.online ? t("Online") : programme.cities.join(t("list separator"))}</td>
            <td className="programme-level">{t(LEVELS[programme.level])} · {t("{count} yrs", { count: programme.years })}</td>
            <td>{programme.language === "IT" ? <span className="muted-line">{t("Italian")}</span> : <span className="chip chip-blue">{programme.language === "EN" ? t("English") : t("IT + EN")}</span>}</td>
            <td><span className={`chip ${programme.access === "OPEN" ? "chip-green" : "chip-orange"}`}>{t(ACCESS[programme.access])}</span></td>
            <td><Icon name="chevronRight" size={16} /></td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="profile-empty">{t("No programmes match. Try fewer words or remove a filter.")}</p>}
      {result.pages > 1 ? <nav className="pager" aria-label={t("Pages")}>
        <span>{t("{from}–{to} of {total}", { from, to, total: t.number(result.total) })}</span>
        <span className="pager-links">
          {result.page > 1 ? <Link href={hrefFor({ ...filters }, result.page - 1)} scroll={false} aria-label={t("Previous page")}><Icon name="chevronLeft" size={16} /></Link> : <span aria-hidden="true"><Icon name="chevronLeft" size={16} /></span>}
          <span className="pager-current">{t("Page {page} of {pages}", { page: result.page, pages: result.pages })}</span>
          {result.page < result.pages ? <Link href={hrefFor({ ...filters }, result.page + 1)} scroll={false} aria-label={t("Next page")}><Icon name="chevronRight" size={16} /></Link> : <span aria-hidden="true"><Icon name="chevronRight" size={16} /></span>}
        </span>
      </nav> : null}
    </section>
  </div>;
}
