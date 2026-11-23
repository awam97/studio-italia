"use client";

import { useState } from "react";

type StudyRegion = { id: string; name: string; city: string; universities: readonly string[]; scholarship: string; note: string };

export const regions: readonly StudyRegion[] = [
  { id: "lombardy", name: "Lombardy", city: "Milan", universities: ["Politecnico di Milano", "University of Milan"], scholarship: "DSU Lombardia", note: "Support may include tuition relief, meals, and accommodation." },
  { id: "lazio", name: "Lazio", city: "Rome", universities: ["Sapienza University of Rome", "University of Rome Tor Vergata"], scholarship: "DiSCo Lazio", note: "Regional right-to-study calls cover eligible universities in Lazio." },
  { id: "emilia", name: "Emilia-Romagna", city: "Bologna", universities: ["University of Bologna", "University of Modena and Reggio Emilia"], scholarship: "ER.GO", note: "ER.GO supports students across Emilia-Romagna universities." },
  { id: "tuscany", name: "Tuscany", city: "Pisa", universities: ["University of Pisa", "University of Florence"], scholarship: "DSU Toscana", note: "Check the annual DSU Toscana call for income and merit requirements." },
  { id: "veneto", name: "Veneto", city: "Padua", universities: ["University of Padua", "Ca' Foscari University of Venice"], scholarship: "ESU Veneto", note: "ESU services include regional scholarship and student support options." },
  { id: "abruzzo", name: "Abruzzo", city: "L'Aquila", universities: ["University of L'Aquila", "University of Teramo"], scholarship: "Regional DSU Abruzzo", note: "Check the regional call for the universities and benefits covered." },
  { id: "basilicata", name: "Basilicata", city: "Potenza", universities: ["University of Basilicata"], scholarship: "ARDSU Basilicata", note: "Regional right-to-study benefits depend on the annual call." },
  { id: "calabria", name: "Calabria", city: "Cosenza", universities: ["University of Calabria", "Mediterranea University of Reggio Calabria"], scholarship: "Regional DSU Calabria", note: "Review the regional call and university-specific procedures." },
  { id: "campania", name: "Campania", city: "Naples", universities: ["University of Naples Federico II", "University of Salerno"], scholarship: "ADISURC", note: "ADISURC publishes benefits and deadlines for Campania students." },
  { id: "friuli", name: "Friuli-Venezia Giulia", city: "Trieste", universities: ["University of Trieste", "University of Udine"], scholarship: "ARDiS FVG", note: "ARDiS manages regional right-to-study services." },
  { id: "liguria", name: "Liguria", city: "Genoa", universities: ["University of Genoa"], scholarship: "ALiSEO", note: "ALiSEO provides regional scholarships, housing, and meals." },
  { id: "marche", name: "Marche", city: "Ancona", universities: ["Marche Polytechnic University", "University of Urbino Carlo Bo"], scholarship: "ERDIS Marche", note: "ERDIS supports eligible students enrolled in Marche institutions." },
  { id: "molise", name: "Molise", city: "Campobasso", universities: ["University of Molise"], scholarship: "Regional DSU Molise", note: "Check the current regional announcement for eligible benefits." },
  { id: "piedmont", name: "Piedmont", city: "Turin", universities: ["Politecnico di Torino", "University of Turin"], scholarship: "EDISU Piemonte", note: "EDISU Piemonte manages scholarships and student services." },
  { id: "puglia", name: "Apulia", city: "Bari", universities: ["University of Bari Aldo Moro", "Politecnico di Bari"], scholarship: "ADISU Puglia", note: "ADISU Puglia publishes the regional scholarship call." },
  { id: "sardinia", name: "Sardinia", city: "Cagliari", universities: ["University of Cagliari", "University of Sassari"], scholarship: "ERSU Sardegna", note: "ERSU Sardegna supports eligible students across the island." },
  { id: "sicily", name: "Sicily", city: "Palermo", universities: ["University of Palermo", "University of Catania"], scholarship: "ERSU Sicilia", note: "Sicily has regional ERSU offices serving different university areas." },
  { id: "trentino", name: "Trentino-Alto Adige", city: "Trento", universities: ["University of Trento", "Free University of Bozen-Bolzano"], scholarship: "Opera Universitaria / regional offices", note: "Autonomous provinces manage their own right-to-study services." },
  { id: "umbria", name: "Umbria", city: "Perugia", universities: ["University of Perugia"], scholarship: "ADiSU Umbria", note: "ADiSU Umbria publishes scholarship and accommodation calls." },
  { id: "aosta", name: "Aosta Valley", city: "Aosta", universities: ["University of Aosta Valley"], scholarship: "Aosta Valley regional office", note: "Verify the current regional support announcement." },
] as const;

export default function StudyDestinations({ advisor = false }: { advisor?: boolean }) {
  const [selected, setSelected] = useState(regions[0]);
  return <div className="destinations-workspace"><section className="portal-card destinations-map-card"><div className="card-heading"><div><span className="phase-eyebrow">EXPLORE ITALY</span><h2>Choose a study region</h2></div><span className="status-pill">{regions.length} regions</span></div><div className="italy-map" aria-label="Map of Italy by region"><img src="/italy-regions.svg" alt="Map of Italy divided into regions" /></div><div className="region-selector" aria-label="Italian regions">{regions.map((region) => <button className={selected.id === region.id ? "active" : ""} type="button" key={region.id} onClick={() => setSelected(region)}><span>{region.name}</span><small>{region.city}</small></button>)}</div></section><section className="portal-card destination-detail"><span className="phase-eyebrow">{selected.city.toUpperCase()} · {selected.name.toUpperCase()}</span><h2>{selected.name}</h2><p className="destination-intro">{advisor ? "Use this regional view to guide your student toward a suitable university and scholarship path." : "Explore universities and regional support options for your study plan."}</p><div className="destination-block"><small>UNIVERSITIES</small>{selected.universities.map((university) => <div className="destination-university" key={university}><span>⌂</span><strong>{university}</strong></div>)}</div><div className="scholarship-block"><small>REGIONAL SCHOLARSHIP AUTHORITY</small><h3>{selected.scholarship}</h3><p>{selected.note}</p><a href="https://www.universitaly.it/it/borse-studio/enti-diritto-studio" target="_blank" rel="noreferrer">Check official scholarship information →</a></div></section></div>;
}
