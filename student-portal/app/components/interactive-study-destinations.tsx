"use client";
import { useState } from "react";
import { regions } from "./study-destinations";
import { ITALY_MAP_HEIGHT, ITALY_MAP_WIDTH, ITALY_REGION_PATHS, projectToMap } from "../../lib/italy-map-data";

const pins = regions.map((region, index) => ({ region, index, ...projectToMap(region.lat, region.lng) }));

export default function InteractiveStudyDestinations({ advisor = false }: { advisor?: boolean }) {
  const [selected, setSelected] = useState(regions[0]);
  const [hovered, setHovered] = useState<string | null>(null);
  const hoveredPin = pins.find((pin) => pin.region.id === hovered);
  const regionIds = Object.keys(ITALY_REGION_PATHS);
  const select = (id: string) => { const region = regions.find((item) => item.id === id); if (region) setSelected(region); };

  return <div className="destinations-workspace"><section className="portal-card destinations-map-card"><div className="card-heading"><div><span className="phase-eyebrow">EXPLORE ITALY</span><h2>Choose a study region</h2></div><span className="status-pill">{regions.length} regions</span></div>
    <div className="italy-map interactive-italy-map" style={{ aspectRatio: `${ITALY_MAP_WIDTH} / ${ITALY_MAP_HEIGHT}` }}>
      <svg viewBox={`0 0 ${ITALY_MAP_WIDTH} ${ITALY_MAP_HEIGHT}`} role="group" aria-label="Interactive map of Italy by region" onMouseLeave={() => setHovered(null)}>
        <g className="italy-regions">{regionIds.map((id) => <path key={id} d={ITALY_REGION_PATHS[id]} className={`italy-region ${selected.id === id ? "active" : ""} ${hovered === id ? "hovered" : ""}`} onMouseEnter={() => setHovered(id)} onClick={() => select(id)} />)}</g>
        <g className="italy-pins">{pins.map(({ region, index, x, y }) => <g key={region.id} className={`italy-pin ${selected.id === region.id ? "active" : ""}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} role="button" tabIndex={0} aria-label={`${region.name}, ${region.city}`} aria-pressed={selected.id === region.id} onMouseEnter={() => setHovered(region.id)} onFocus={() => setHovered(region.id)} onBlur={() => setHovered(null)} onClick={() => setSelected(region)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(region); } }}><circle r="9" /><text dy="3.2">{index + 1}</text></g>)}</g>
      </svg>
      {hoveredPin && <div className="italy-map-tooltip" style={{ left: `${(hoveredPin.x / ITALY_MAP_WIDTH) * 100}%`, top: `${(hoveredPin.y / ITALY_MAP_HEIGHT) * 100}%` }}><strong>{hoveredPin.region.name}</strong><span>{hoveredPin.region.city} · {hoveredPin.region.universities.length} {hoveredPin.region.universities.length === 1 ? "university" : "universities"}</span></div>}
    </div>
    <div className="region-selector" aria-label="Italian regions">{regions.map((region, index) => <button className={selected.id === region.id ? "active" : ""} type="button" key={region.id} onClick={() => setSelected(region)} onMouseEnter={() => setHovered(region.id)} onMouseLeave={() => setHovered(null)}><span><b>{index + 1}</b> {region.name}</span><small>{region.city}</small></button>)}</div></section><section className="portal-card destination-detail"><span className="phase-eyebrow">{selected.city.toUpperCase()} · {selected.name.toUpperCase()}</span><h2>{selected.name}</h2><p className="destination-intro">{advisor ? "Use this regional view to guide your student toward a suitable university and scholarship path." : "Explore universities and regional support options for your study plan."}</p><div className="destination-block"><small>UNIVERSITIES</small>{selected.universities.map((university) => <div className="destination-university" key={university}><span>⌂</span><strong>{university}</strong></div>)}</div><div className="scholarship-block"><small>REGIONAL SCHOLARSHIP AUTHORITY</small><h3>{selected.scholarship}</h3><p>{selected.note}</p><a href="https://www.universitaly.it/it/borse-studio/enti-diritto-studio" target="_blank" rel="noreferrer">Check official scholarship information →</a></div></section></div>;
}
