"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { regions, type StudyRegion } from "./study-destinations";
import { ITALIAN_UNIVERSITIES, universitySlug, type ItalianUniversity } from "../../lib/italian-universities";
import Icon from "./portal-icon";
import InfoTip from "./info-tip";
import { Modal } from "./compact-ui";
import { useT } from "./i18n-provider";
import type { Translate } from "../../lib/i18n/translate";
import { ITALY_MAP_HEIGHT, ITALY_MAP_WIDTH, ITALY_REGION_PATHS, projectToMap } from "../../lib/italy-map-data";

const pins = regions.map((region) => ({ region, ...projectToMap(region.lat, region.lng) }));
const cityPins = regions.flatMap((region) => region.cities.map((city) => ({ region, city, ...projectToMap(city.lat, city.lng) })));
const regionByMurName = new Map<string, StudyRegion>(regions.map((region) => [region.murName, region]));
const universityCount = (t: Translate, count: number) => count === 1 ? t("1 university") : t("{count} universities", { count });
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Tooltip = { x: number; y: number; title: string; detail: string };
type TypeFilter = "ALL" | "PUBLIC" | "PRIVATE" | "ONLINE";
type ProgrammeSummaries = Record<string, { total: number; english: number }>;

const TYPE_LABELS = { ALL: "All", PUBLIC: "Public", PRIVATE: "Private", ONLINE: "Online" } as const;
const typeChip = (t: Translate, type: string) => <span className={`chip ${type === "PUBLIC" ? "chip-blue" : type === "ONLINE" ? "chip-orange" : "chip-grey"}`}>{type in TYPE_LABELS ? t(TYPE_LABELS[type as TypeFilter]) : type}</span>;

function RegionMap({ selectedId, onSelect, regionCount }: { selectedId: string | null; onSelect: (id: string) => void; regionCount: (region: StudyRegion) => number }) {
  const t = useT();
  const [hovered, setHovered] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);
  const hoverRegion = (id: string | null) => {
    setHovered(id);
    const pin = pins.find((item) => item.region.id === id);
    setTooltip(pin ? { x: pin.x, y: pin.y, title: t.dynamic(pin.region.name), detail: `${pin.region.city} · ${universityCount(t, regionCount(pin.region))}` } : null);
  };
  return <div className="italy-map interactive-italy-map" style={{ aspectRatio: `${ITALY_MAP_WIDTH} / ${ITALY_MAP_HEIGHT}` }}>
    <svg viewBox={`0 0 ${ITALY_MAP_WIDTH} ${ITALY_MAP_HEIGHT}`} role="group" aria-label={t("Interactive map of Italy by region")} onMouseLeave={() => hoverRegion(null)}>
      <g className="italy-regions">{Object.keys(ITALY_REGION_PATHS).map((id) => <path key={id} d={ITALY_REGION_PATHS[id]} className={`italy-region ${selectedId === id ? "active" : ""} ${hovered === id ? "hovered" : ""}`} onMouseEnter={() => hoverRegion(id)} onClick={() => onSelect(id)} />)}</g>
      <g className="italy-city-pins">{cityPins.filter((pin) => pin.region.id === selectedId).map(({ city, x, y }) => <circle key={city.name} className="italy-city-pin" cx={x.toFixed(1)} cy={y.toFixed(1)} r={2.5 + Math.min(city.universities.length, 10) * 0.35} onMouseEnter={() => setTooltip({ x, y, title: city.name, detail: universityCount(t, city.universities.length) })} onMouseLeave={() => setTooltip(null)}><title>{`${city.name}: ${universityCount(t, city.universities.length)}`}</title></circle>)}</g>
      <g className="italy-pins">{pins.map(({ region, x, y }) => <g key={region.id} className={`italy-pin ${selectedId === region.id ? "active" : ""}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} role="button" tabIndex={0} aria-label={`${t.dynamic(region.name)}, ${universityCount(t, regionCount(region))}`} aria-pressed={selectedId === region.id} onMouseEnter={() => hoverRegion(region.id)} onFocus={() => hoverRegion(region.id)} onBlur={() => hoverRegion(null)} onClick={() => onSelect(region.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(region.id); } }}><circle r="9" /><text dy="3.2">{regionCount(region)}</text></g>)}</g>
    </svg>
    {tooltip && <div className="italy-map-tooltip" style={{ left: `${(tooltip.x / ITALY_MAP_WIDTH) * 100}%`, top: `${(tooltip.y / ITALY_MAP_HEIGHT) * 100}%` }}><strong>{tooltip.title}</strong><span>{tooltip.detail}</span></div>}
  </div>;
}

export default function InteractiveStudyDestinations({ advisor = false, summaries = {}, initialRegion }: { advisor?: boolean; summaries?: ProgrammeSummaries; initialRegion?: string }) {
  const t = useT();
  const profileHref = (name: string) => `/${advisor ? "advisor" : "student"}/destinations/${universitySlug(name)}`;
  const [selectedId, setSelectedId] = useState<string | null>(initialRegion ?? null);
  const [city, setCity] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [mapOpen, setMapOpen] = useState(false);
  const selected = regions.find((region) => region.id === selectedId) ?? null;

  const typeOk = (type: string) => typeFilter === "ALL" || type === typeFilter;
  const regionCount = (region: StudyRegion) => region.universities.filter((university) => typeOk(university.type)).length;
  const select = (id: string | null) => { setSelectedId(id); setCity(null); setQuery(""); setMapOpen(false); };
  const byProgrammes = (a: ItalianUniversity, b: ItalianUniversity) => (summaries[b.name]?.total ?? 0) - (summaries[a.name]?.total ?? 0) || a.name.localeCompare(b.name, "it");

  const term = normalize(query.trim());
  const matches = useMemo(() => term ? ITALIAN_UNIVERSITIES.filter((university) => normalize(`${university.name} ${university.city} ${university.region} ${regionByMurName.get(university.region)?.name ?? ""}`).includes(term)) : [], [term]);
  const scope = term ? matches : selected ? selected.universities : ITALIAN_UNIVERSITIES;
  const typed = scope.filter((university) => typeOk(university.type));
  const cities = selected && !term ? selected.cities.map((item) => ({ name: item.name, count: item.universities.filter((university) => typeOk(university.type)).length })).filter((item) => item.count) : [];
  const visible = (city && !term ? typed.filter((university) => university.city === city) : typed).slice().sort(byProgrammes);
  const totalForType = ITALIAN_UNIVERSITIES.filter((university) => typeOk(university.type)).length;

  const regionSelect = (id: string) => <label className="region-select"><span className="visually-hidden">{t("Region")}</span>
    <select id={id} value={selectedId ?? ""} onChange={(event) => select(event.target.value || null)}>
      <option value="">{t("All of Italy")} ({totalForType})</option>
      {[...regions].sort((a, b) => b.universities.length - a.universities.length || a.name.localeCompare(b.name)).map((region) => <option key={region.id} value={region.id}>{t.dynamic(region.name)} ({regionCount(region)})</option>)}
    </select><Icon name="chevronDown" size={16} /></label>;

  return <div className="destinations">
    <div className="destinations-toolbar">
      <label className="destinations-search"><Icon name="search" size={18} /><span className="visually-hidden">{t("Search universities, cities or regions")}</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Search universities, cities or regions")} /></label>
      <div className="segmented type-filter swipe-row" role="group" aria-label={t("University type")}>{(Object.keys(TYPE_LABELS) as TypeFilter[]).map((type) => <button type="button" key={type} aria-pressed={typeFilter === type} onClick={() => { setTypeFilter(type); setCity(null); }}>{t(TYPE_LABELS[type])}</button>)}</div>
      <div className="destinations-mobile-controls">{regionSelect("region-mobile")}<button type="button" className="secondary-button" onClick={() => setMapOpen(true)} aria-haspopup="dialog"><Icon name="destinations" size={16} />{t("Map")}</button></div>
    </div>
    <div className="destinations-workspace">
      <section className="portal-card destinations-map-card">
        <div className="card-heading"><h2 className="quiet-title">{t("Regions")}</h2>{regionSelect("region-desktop")}</div>
        <RegionMap selectedId={selectedId} onSelect={(id) => select(id)} regionCount={regionCount} />
      </section>
      <section className="portal-card destination-detail" aria-live="polite">
        <div className="destination-detail-head">
          {term ? <h2>{visible.length === 1 ? t("1 match for “{query}”", { query: query.trim() }) : t("{count} matches for “{query}”", { count: visible.length, query: query.trim() })}</h2>
            : <nav className="destination-crumbs" aria-label={t("Region")}>{selected ? <><button type="button" className="crumb-link" onClick={() => select(null)}>{t("Italy")}</button><Icon name="chevronRight" size={14} /></> : null}<h2>{selected ? t.dynamic(selected.name) : t("All of Italy")}<span className="heading-count">{visible.length}</span></h2></nav>}
          {term ? <button type="button" className="secondary-button" onClick={() => setQuery("")}>{t("Clear")}</button>
            : selected ? <span className="scholarship-inline">{t("Scholarships:")} <strong>{t.dynamic(selected.scholarship)}</strong><InfoTip label={t("About scholarships and sources")} align="right"><p>{t.dynamic(selected.note)} <a href="https://www.universitaly.it/it/borse-studio/enti-diritto-studio" target="_blank" rel="noreferrer">{t("Official scholarship information")}</a></p><p>{t("University list: MUR,")} <a href="https://ustat.mur.gov.it/dati/didattica/italia/atenei" target="_blank" rel="noreferrer">USTAT “tutti gli atenei”</a>. {t("Online universities are shown at their legal seat but teach across Italy.")}</p></InfoTip></span>
            : <InfoTip label={t("About this list")} align="right"><p>{t("All universities recognised by MUR, from")} <a href="https://ustat.mur.gov.it/dati/didattica/italia/atenei" target="_blank" rel="noreferrer">USTAT “tutti gli atenei”</a>. {t("Pick a region to see its scholarship agency.")} {t("Online universities are shown at their legal seat but teach across Italy.")}</p></InfoTip>}
        </div>
        {cities.length > 1 ? <div className="city-chips swipe-row" role="group" aria-label={t("City")}>
          <button type="button" aria-pressed={city === null} onClick={() => setCity(null)}>{t("All cities")} <b>{typed.length}</b></button>
          {cities.map((item) => <button type="button" key={item.name} aria-pressed={city === item.name} onClick={() => setCity(item.name)}>{item.name} <b>{item.count}</b></button>)}
        </div> : null}
        <div className="uni-list" role="list">
          <div className="uni-list-head" aria-hidden="true"><span>{t("University")}</span><span>{t("City")}</span><span>{t("Programmes")}</span><span>{t("In English")}</span><span>{t("Type")}</span><span /></div>
          {visible.length ? visible.map((university) => {
            const summary = summaries[university.name];
            const regionName = t.dynamic(regionByMurName.get(university.region)?.name ?? university.region);
            const showRegion = !selected || Boolean(term);
            return <Link role="listitem" className="uni-row" key={university.name} href={profileHref(university.name)}>
              <span className="uni-name"><strong>{university.name}</strong><small className="uni-meta">{university.city}{showRegion ? ` · ${regionName}` : ""} · {summary?.total ? `${t("{count} programmes", { count: summary.total })}${summary.english ? ` · ${t("{count} in English", { count: summary.english })}` : ""}` : t("PhD and advanced programmes")}</small></span>
              <span className="uni-city">{university.city}{showRegion ? <small>{regionName}</small> : null}</span>
              <span className="uni-num">{summary?.total ? summary.total : <small>{t("PhD only")}</small>}</span>
              <span className="uni-num">{summary?.total ? summary.english : "–"}</span>
              <span className="uni-type">{typeChip(t, university.type)}</span>
              <Icon name="chevronRight" size={16} />
            </Link>;
          }) : <p className="muted-line">{term ? t("No universities match. Try a city or region, or change the filter.") : t("No universities of this type here.")}</p>}
        </div>
      </section>
    </div>
    <Modal open={mapOpen} onClose={() => setMapOpen(false)} title={t("Choose a region")}>
      <div className="region-sheet">
        <RegionMap selectedId={selectedId} onSelect={(id) => select(id)} regionCount={regionCount} />
        <div className="region-sheet-list">
          <button type="button" aria-pressed={selectedId === null} onClick={() => select(null)}><span>{t("All of Italy")}</span><b>{totalForType}</b></button>
          {[...regions].sort((a, b) => b.universities.length - a.universities.length || a.name.localeCompare(b.name)).map((region) => <button type="button" key={region.id} aria-pressed={selectedId === region.id} onClick={() => select(region.id)}><span>{t.dynamic(region.name)}</span><b>{regionCount(region)}</b></button>)}
        </div>
      </div>
    </Modal>
  </div>;
}
