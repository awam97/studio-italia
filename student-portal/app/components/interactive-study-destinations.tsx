"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { regions, type StudyRegion } from "./study-destinations";
import { ITALIAN_UNIVERSITIES, universitySlug } from "../../lib/italian-universities";
import Icon from "./portal-icon";
import { ITALY_MAP_HEIGHT, ITALY_MAP_WIDTH, ITALY_REGION_PATHS, projectToMap } from "../../lib/italy-map-data";

const pins = regions.map((region) => ({ region, ...projectToMap(region.lat, region.lng) }));
const cityPins = regions.flatMap((region) => region.cities.map((city) => ({ region, city, ...projectToMap(city.lat, city.lng) })));
const universityCount = (count: number) => `${count} ${count === 1 ? "university" : "universities"}`;
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Tooltip = { x: number; y: number; title: string; detail: string };

type ProgrammeSummaries = Record<string, { total: number; english: number }>;
const programmeLabel = (summary?: { total: number; english: number }) => summary?.total ? `${summary.total} programmes${summary.english ? ` · ${summary.english} in English` : ""}` : "PhD and advanced programmes";

export default function InteractiveStudyDestinations({ advisor = false, summaries = {} }: { advisor?: boolean; summaries?: ProgrammeSummaries }) {
  const profileHref = (name: string) => `/${advisor ? "advisor" : "student"}/destinations/${universitySlug(name)}`;
  const [selected, setSelected] = useState<StudyRegion>(regions[0]);
  const [hovered, setHovered] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "PUBLIC" | "PRIVATE" | "ONLINE">("ALL");
  const [showAllRegions, setShowAllRegions] = useState(false);
  const regionIds = Object.keys(ITALY_REGION_PATHS);
  const select = (id: string) => { const region = regions.find((item) => item.id === id); if (region) setSelected(region); };
  const hoverRegion = (id: string | null) => {
    setHovered(id);
    const pin = pins.find((item) => item.region.id === id);
    setTooltip(pin ? { x: pin.x, y: pin.y, title: pin.region.name, detail: `${pin.region.city} · ${universityCount(pin.region.universities.length)}` } : null);
  };
  const matches = useMemo(() => {
    const term = normalize(query.trim());
    if (!term) return [];
    return ITALIAN_UNIVERSITIES.filter((university) => normalize(`${university.name} ${university.city} ${university.region}`).includes(term));
  }, [query]);

  const typeOk = (type: string) => typeFilter === "ALL" || type === typeFilter;
  const visibleCities = selected.cities.map((city) => ({ ...city, universities: city.universities.filter((university) => typeOk(university.type)) })).filter((city) => city.universities.length);
  const visibleCount = visibleCities.reduce((total, city) => total + city.universities.length, 0);
  const regionCount = (region: StudyRegion) => region.universities.filter((university) => typeOk(university.type)).length;
  const filteredMatches = matches.filter((university) => typeOk(university.type));
  const typeChip = (type: string) => <span className={`chip ${type === "PUBLIC" ? "chip-blue" : "chip-grey"}`}>{type === "PUBLIC" ? "Public" : type === "PRIVATE" ? "Private" : "Online"}</span>;

  return <div className="destinations">
    <div className="destinations-toolbar">
      <label className="destinations-search"><Icon name="search" size={18} /><span className="visually-hidden">Search universities, cities or regions</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search universities, cities or regions" /></label>
      <div className="filter-chips" role="group" aria-label="University type">{(["ALL", "PUBLIC", "PRIVATE", "ONLINE"] as const).map((type) => <button type="button" key={type} className={typeFilter === type ? "active" : ""} aria-pressed={typeFilter === type} onClick={() => setTypeFilter(type)}>{type === "ALL" ? "All" : type === "PUBLIC" ? "Public" : type === "PRIVATE" ? "Private" : "Online"}</button>)}</div>
    </div>
    <div className="destinations-workspace">
      <section className="portal-card destinations-map-card">
        <div className="card-heading"><h2>Choose a region</h2><span className="chip chip-green">{ITALIAN_UNIVERSITIES.filter((university) => typeOk(university.type)).length} universities</span></div>
        <div className="italy-map interactive-italy-map" style={{ aspectRatio: `${ITALY_MAP_WIDTH} / ${ITALY_MAP_HEIGHT}` }}>
          <svg viewBox={`0 0 ${ITALY_MAP_WIDTH} ${ITALY_MAP_HEIGHT}`} role="group" aria-label="Interactive map of Italy by region" onMouseLeave={() => hoverRegion(null)}>
            <g className="italy-regions">{regionIds.map((id) => <path key={id} d={ITALY_REGION_PATHS[id]} className={`italy-region ${selected.id === id ? "active" : ""} ${hovered === id ? "hovered" : ""}`} onMouseEnter={() => hoverRegion(id)} onClick={() => select(id)} />)}</g>
            <g className="italy-city-pins">{cityPins.filter((pin) => pin.region.id === selected.id).map(({ city, x, y }) => <circle key={city.name} className="italy-city-pin" cx={x.toFixed(1)} cy={y.toFixed(1)} r={2.5 + Math.min(city.universities.length, 10) * 0.35} onMouseEnter={() => setTooltip({ x, y, title: city.name, detail: universityCount(city.universities.length) })} onMouseLeave={() => setTooltip(null)}><title>{`${city.name}: ${universityCount(city.universities.length)}`}</title></circle>)}</g>
            <g className="italy-pins">{pins.map(({ region, x, y }) => <g key={region.id} className={`italy-pin ${selected.id === region.id ? "active" : ""}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} role="button" tabIndex={0} aria-label={`${region.name}, ${universityCount(regionCount(region))}`} aria-pressed={selected.id === region.id} onMouseEnter={() => hoverRegion(region.id)} onFocus={() => hoverRegion(region.id)} onBlur={() => hoverRegion(null)} onClick={() => { setSelected(region); setQuery(""); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(region); setQuery(""); } }}><circle r="9" /><text dy="3.2">{regionCount(region)}</text></g>)}</g>
          </svg>
          {tooltip && <div className="italy-map-tooltip" style={{ left: `${(tooltip.x / ITALY_MAP_WIDTH) * 100}%`, top: `${(tooltip.y / ITALY_MAP_HEIGHT) * 100}%` }}><strong>{tooltip.title}</strong><span>{tooltip.detail}</span></div>}
        </div>
        <div className={`region-list ${showAllRegions ? "is-expanded" : ""}`} aria-label="Italian regions">{[...regions].sort((a, b) => b.universities.length - a.universities.length).map((region) => <button className={selected.id === region.id ? "active" : ""} type="button" key={region.id} onClick={() => { setSelected(region); setQuery(""); }} onMouseEnter={() => hoverRegion(region.id)} onMouseLeave={() => hoverRegion(null)}><span>{region.name}</span><b>{regionCount(region)}</b></button>)}</div>
        <button type="button" className="text-link region-list-toggle" onClick={() => setShowAllRegions((value) => !value)}>{showAllRegions ? "Show fewer regions" : `Show all ${regions.length} regions`}</button>
      </section>
      {query.trim() ? <section className="portal-card destination-detail" aria-live="polite">
        <div className="destination-detail-head"><div><span className="eyebrow">Search</span><h2>{filteredMatches.length} {filteredMatches.length === 1 ? "match" : "matches"} for “{query.trim()}”</h2></div><button type="button" className="secondary-button" onClick={() => setQuery("")}>Clear</button></div>
        <div className="destination-list">{filteredMatches.length ? filteredMatches.map((university) => { const region = regions.find((item) => item.murName === university.region)!; return <Link className="destination-university" key={university.name} href={profileHref(university.name)}><div><strong>{university.name}</strong><small>{university.city} · {region.name} · {programmeLabel(summaries[university.name])}</small></div>{typeChip(university.type)}<Icon name="chevronRight" size={16} /></Link>; }) : <p className="muted-line">No universities match. Try a city or region, or change the filter.</p>}</div>
      </section> : <section className="portal-card destination-detail">
        <div className="destination-detail-head">
          <div><span className="eyebrow">{selected.city} · {selected.name}</span><h2>{selected.name}</h2><p className="muted-line small">{universityCount(visibleCount)} in {visibleCities.length} {visibleCities.length === 1 ? "city" : "cities"}</p></div>
          <div className="scholarship-box"><small>Scholarship authority</small><strong>{selected.scholarship}</strong><a href="https://www.universitaly.it/it/borse-studio/enti-diritto-studio" target="_blank" rel="noreferrer">Official scholarship information <Icon name="external" size={12} /></a></div>
        </div>
        {visibleCities.length > 1 ? <div className="city-chips">{visibleCities.map((city) => <a className="chip chip-grey" href={`#city-${universitySlug(city.name)}`} key={city.name}>{city.name} {city.universities.length}</a>)}</div> : null}
        <div className="destination-list">{visibleCities.length ? visibleCities.map((city) => <div className="destination-city" id={`city-${universitySlug(city.name)}`} key={city.name}><h3>{city.name} <span className="chip chip-grey">{city.universities.length}</span></h3>{city.universities.map((university) => <Link className="destination-university" key={university.name} href={profileHref(university.name)}><div><strong>{university.name}</strong><small>{programmeLabel(summaries[university.name])}</small></div>{typeChip(university.type)}<Icon name="chevronRight" size={16} /></Link>)}</div>) : <p className="muted-line">No universities of this type in {selected.name}.</p>}</div>
        <p className="destinations-source">{selected.note} University list: MUR, <a href="https://ustat.mur.gov.it/dati/didattica/italia/atenei" target="_blank" rel="noreferrer">USTAT “tutti gli atenei”</a>. Online universities are shown at their legal seat but teach across Italy.</p>
      </section>}
    </div>
  </div>;
}
