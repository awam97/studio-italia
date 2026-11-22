"use client";

import { useState } from "react";

type StudyRegion = { id: string; name: string; city: string; universities: readonly string[]; scholarship: string; note: string };

const regions: readonly StudyRegion[] = [
  { id: "lombardy", name: "Lombardy", city: "Milan", universities: ["Politecnico di Milano", "University of Milan"], scholarship: "DSU Lombardia", note: "Support may include tuition relief, meals, and accommodation." },
  { id: "lazio", name: "Lazio", city: "Rome", universities: ["Sapienza University of Rome", "University of Rome Tor Vergata"], scholarship: "DiSCo Lazio", note: "Regional right-to-study calls cover eligible universities in Lazio." },
  { id: "emilia", name: "Emilia-Romagna", city: "Bologna", universities: ["University of Bologna", "University of Modena and Reggio Emilia"], scholarship: "ER.GO", note: "ER.GO supports students across Emilia-Romagna universities." },
  { id: "tuscany", name: "Tuscany", city: "Pisa", universities: ["University of Pisa", "University of Florence"], scholarship: "DSU Toscana", note: "Check the annual DSU Toscana call for income and merit requirements." },
  { id: "veneto", name: "Veneto", city: "Padua", universities: ["University of Padua", "Ca' Foscari University of Venice"], scholarship: "ESU Veneto", note: "ESU services include regional scholarship and student support options." },
] as const;

export default function StudyDestinations({ advisor = false }: { advisor?: boolean }) {
  const [selected, setSelected] = useState(regions[0]);
  return <div className="destinations-workspace"><section className="portal-card destinations-map-card"><div className="card-heading"><div><span className="phase-eyebrow">EXPLORE ITALY</span><h2>Choose a study region</h2></div><span className="status-pill">{regions.length} regions</span></div><div className="italy-map" aria-label="Interactive map of Italy"><svg viewBox="0 0 220 430" role="img" aria-label="Stylized map of Italy"><path d="M91 17 125 8l26 19-17 23 17 27-9 28 19 28-10 28 13 29-19 21 9 34-21 20 7 30-23 29-12 33-22 11-7-25-17-19 9-25-15-27 16-24-10-30 19-22-9-26 13-26-8-25 18-20-7-29 14-20Z" /></svg>{regions.map((region, index) => <button className={`map-region map-region-${index + 1} ${selected.id === region.id ? "active" : ""}`} type="button" key={region.id} onClick={() => setSelected(region)} aria-label={`Show ${region.name}`}><span>{index + 1}</span></button>)}</div><div className="map-legend"><span><i className="legend-dot active" />Selected region</span><span><i className="legend-dot" />Available destination</span></div></section><section className="portal-card destination-detail"><span className="phase-eyebrow">{selected.city.toUpperCase()} · {selected.name.toUpperCase()}</span><h2>{selected.name}</h2><p className="destination-intro">{advisor ? "Use this regional view to guide your student toward a suitable university and scholarship path." : "Explore universities and regional support options for your study plan."}</p><div className="destination-block"><small>UNIVERSITIES</small>{selected.universities.map((university) => <div className="destination-university" key={university}><span>⌂</span><strong>{university}</strong></div>)}</div><div className="scholarship-block"><small>REGIONAL SCHOLARSHIP AUTHORITY</small><h3>{selected.scholarship}</h3><p>{selected.note}</p><a href="https://www.universitaly.it/borse-studio" target="_blank" rel="noreferrer">Check official scholarship information →</a></div></section></div>;
}
