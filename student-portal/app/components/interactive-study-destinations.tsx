"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { regions, type StudyRegion } from "./study-destinations";
import { ITALIAN_UNIVERSITIES, universitySlug } from "../../lib/italian-universities";
import { UNIVERSITY_TYPE_LABELS } from "../../lib/study-catalog";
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

  return <div className="destinations-workspace"><section className="portal-card destinations-map-card"><div className="card-heading"><div><span className="phase-eyebrow">EXPLORE ITALY</span><h2>Choose a study region</h2></div><span className="status-pill">{ITALIAN_UNIVERSITIES.length} universities · {regions.length} regions</span></div>
    <div className="italy-map interactive-italy-map" style={{ aspectRatio: `${ITALY_MAP_WIDTH} / ${ITALY_MAP_HEIGHT}` }}>
      <svg viewBox={`0 0 ${ITALY_MAP_WIDTH} ${ITALY_MAP_HEIGHT}`} role="group" aria-label="Interactive map of Italy by region" onMouseLeave={() => hoverRegion(null)}>
        <g className="italy-regions">{regionIds.map((id) => <path key={id} d={ITALY_REGION_PATHS[id]} className={`italy-region ${selected.id === id ? "active" : ""} ${hovered === id ? "hovered" : ""}`} onMouseEnter={() => hoverRegion(id)} onClick={() => select(id)} />)}</g>
        <g className="italy-city-pins">{cityPins.filter((pin) => pin.region.id === selected.id).map(({ city, x, y }) => <circle key={city.name} className="italy-city-pin" cx={x.toFixed(1)} cy={y.toFixed(1)} r={2.5 + Math.min(city.universities.length, 10) * 0.35} onMouseEnter={() => setTooltip({ x, y, title: city.name, detail: universityCount(city.universities.length) })} onMouseLeave={() => setTooltip(null)}><title>{`${city.name}: ${universityCount(city.universities.length)}`}</title></circle>)}</g>
        <g className="italy-pins">{pins.map(({ region, x, y }) => <g key={region.id} className={`italy-pin ${selected.id === region.id ? "active" : ""}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} role="button" tabIndex={0} aria-label={`${region.name}, ${universityCount(region.universities.length)}`} aria-pressed={selected.id === region.id} onMouseEnter={() => hoverRegion(region.id)} onFocus={() => hoverRegion(region.id)} onBlur={() => hoverRegion(null)} onClick={() => setSelected(region)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(region); } }}><circle r="9" /><text dy="3.2">{region.universities.length}</text></g>)}</g>
      </svg>
      {tooltip && <div className="italy-map-tooltip" style={{ left: `${(tooltip.x / ITALY_MAP_WIDTH) * 100}%`, top: `${(tooltip.y / ITALY_MAP_HEIGHT) * 100}%` }}><strong>{tooltip.title}</strong><span>{tooltip.detail}</span></div>}
    </div>
    <p className="destinations-map-note">Numbers on the map show how many universities each region has. Dots mark university cities in the selected region.</p>
    <div className="university-search"><label><span>Find a university</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search all ${ITALIAN_UNIVERSITIES.length} universities, cities or regions…`} /></label>
      {query.trim() && <div className="university-search-results" aria-live="polite">{matches.length ? matches.map((university) => { const region = regions.find((item) => item.murName === university.region)!; return <Link key={university.name} href={profileHref(university.name)} onClick={() => setSelected(region)}><strong>{university.name}</strong><small>{university.city} · {region.name} · {UNIVERSITY_TYPE_LABELS[university.type]} · {programmeLabel(summaries[university.name])}</small></Link>; }) : <p>No universities match “{query.trim()}”.</p>}</div>}
    </div>
    <div className="region-selector" aria-label="Italian regions">{regions.map((region) => <button className={selected.id === region.id ? "active" : ""} type="button" key={region.id} onClick={() => setSelected(region)} onMouseEnter={() => hoverRegion(region.id)} onMouseLeave={() => hoverRegion(null)}><span>{region.name}</span><small>{universityCount(region.universities.length)}</small></button>)}</div></section><section className="portal-card destination-detail"><span className="phase-eyebrow">{selected.city.toUpperCase()} · {selected.name.toUpperCase()}</span><h2>{selected.name}</h2><p className="destination-intro">{advisor ? "Open a university to compare its programmes, fees, scholarships and housing with your student." : "Open a university to see its degree programmes, fees, scholarships and housing."}</p><div className="destination-block"><small>UNIVERSITIES · {universityCount(selected.universities.length).toUpperCase()} IN {selected.cities.length} {selected.cities.length === 1 ? "CITY" : "CITIES"}</small>{selected.cities.map((city) => <div className="destination-city" key={city.name}><h3>{city.name} <span>{city.universities.length}</span></h3>{city.universities.map((university) => <Link className="destination-university" key={university.name} href={profileHref(university.name)}><span>⌂</span><div><strong>{university.name}</strong><small className={`university-type university-type-${university.type.toLowerCase()}`}>{UNIVERSITY_TYPE_LABELS[university.type]} · {programmeLabel(summaries[university.name])}</small></div><em aria-hidden="true">›</em></Link>)}</div>)}</div><div className="scholarship-block"><small>REGIONAL SCHOLARSHIP AUTHORITY</small><h3>{selected.scholarship}</h3><p>{selected.note}</p><a href="https://www.universitaly.it/it/borse-studio/enti-diritto-studio" target="_blank" rel="noreferrer">Check official scholarship information →</a></div><p className="destinations-source">University list: Ministry of University and Research (MUR), <a href="https://ustat.mur.gov.it/dati/didattica/italia/atenei" target="_blank" rel="noreferrer">USTAT “tutti gli atenei”</a>. Online universities are shown at their legal seat but teach across Italy.</p></section></div>;
}
