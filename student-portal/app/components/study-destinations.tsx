import { ITALIAN_UNIVERSITIES, ITALIAN_UNIVERSITY_CITIES, type ItalianUniversity } from "../../lib/italian-universities";

// The 20 Italian regions with their regional right-to-study (DSU) authority. `murName` is the region name MUR uses,
// which links each region to its universities in lib/italian-universities.ts. `city`/`lat`/`lng` place the region pin.
const REGION_INFO = [
  { id: "lombardy", name: "Lombardy", murName: "Lombardia", city: "Milan", lat: 45.4642, lng: 9.19, scholarship: "DSU Lombardia", note: "Support may include tuition relief, meals, and accommodation." },
  { id: "lazio", name: "Lazio", murName: "Lazio", city: "Rome", lat: 41.9028, lng: 12.4964, scholarship: "DiSCo Lazio", note: "Regional right-to-study calls cover eligible universities in Lazio." },
  { id: "emilia", name: "Emilia-Romagna", murName: "Emilia-Romagna", city: "Bologna", lat: 44.4949, lng: 11.3426, scholarship: "ER.GO", note: "ER.GO supports students across Emilia-Romagna universities." },
  { id: "tuscany", name: "Tuscany", murName: "Toscana", city: "Pisa", lat: 43.7228, lng: 10.4017, scholarship: "DSU Toscana", note: "Check the annual DSU Toscana call for income and merit requirements." },
  { id: "veneto", name: "Veneto", murName: "Veneto", city: "Padua", lat: 45.4064, lng: 11.8768, scholarship: "ESU Veneto", note: "ESU services include regional scholarship and student support options." },
  { id: "abruzzo", name: "Abruzzo", murName: "Abruzzo", city: "L'Aquila", lat: 42.3498, lng: 13.3995, scholarship: "Regional DSU Abruzzo", note: "Check the regional call for the universities and benefits covered." },
  { id: "basilicata", name: "Basilicata", murName: "Basilicata", city: "Potenza", lat: 40.6404, lng: 15.8056, scholarship: "ARDSU Basilicata", note: "Regional right-to-study benefits depend on the annual call." },
  { id: "calabria", name: "Calabria", murName: "Calabria", city: "Cosenza", lat: 39.2983, lng: 16.2536, scholarship: "Regional DSU Calabria", note: "Review the regional call and university-specific procedures." },
  { id: "campania", name: "Campania", murName: "Campania", city: "Naples", lat: 40.8518, lng: 14.2681, scholarship: "ADISURC", note: "ADISURC publishes benefits and deadlines for Campania students." },
  { id: "friuli", name: "Friuli-Venezia Giulia", murName: "Friuli-Venezia Giulia", city: "Trieste", lat: 45.6495, lng: 13.7768, scholarship: "ARDiS FVG", note: "ARDiS manages regional right-to-study services." },
  { id: "liguria", name: "Liguria", murName: "Liguria", city: "Genoa", lat: 44.4056, lng: 8.9463, scholarship: "ALiSEO", note: "ALiSEO provides regional scholarships, housing, and meals." },
  { id: "marche", name: "Marche", murName: "Marche", city: "Ancona", lat: 43.6158, lng: 13.5189, scholarship: "ERDIS Marche", note: "ERDIS supports eligible students enrolled in Marche institutions." },
  { id: "molise", name: "Molise", murName: "Molise", city: "Campobasso", lat: 41.5603, lng: 14.6627, scholarship: "Regional DSU Molise", note: "Check the current regional announcement for eligible benefits." },
  { id: "piedmont", name: "Piedmont", murName: "Piemonte", city: "Turin", lat: 45.0703, lng: 7.6869, scholarship: "EDISU Piemonte", note: "EDISU Piemonte manages scholarships and student services." },
  { id: "puglia", name: "Apulia", murName: "Puglia", city: "Bari", lat: 41.1171, lng: 16.8719, scholarship: "ADISU Puglia", note: "ADISU Puglia publishes the regional scholarship call." },
  { id: "sardinia", name: "Sardinia", murName: "Sardegna", city: "Cagliari", lat: 39.2238, lng: 9.1217, scholarship: "ERSU Sardegna", note: "ERSU Sardegna supports eligible students across the island." },
  { id: "sicily", name: "Sicily", murName: "Sicilia", city: "Palermo", lat: 38.1157, lng: 13.3615, scholarship: "ERSU Sicilia", note: "Sicily has regional ERSU offices serving different university areas." },
  { id: "trentino", name: "Trentino-Alto Adige", murName: "Trentino-Alto Adige", city: "Trento", lat: 46.0748, lng: 11.1217, scholarship: "Opera Universitaria / regional offices", note: "Autonomous provinces manage their own right-to-study services." },
  { id: "umbria", name: "Umbria", murName: "Umbria", city: "Perugia", lat: 43.1107, lng: 12.3908, scholarship: "ADiSU Umbria", note: "ADiSU Umbria publishes scholarship and accommodation calls." },
  { id: "aosta", name: "Aosta Valley", murName: "Valle d'Aosta", city: "Aosta", lat: 45.7372, lng: 7.3201, scholarship: "Aosta Valley regional office", note: "Verify the current regional support announcement." },
] as const;

export type StudyCity = { name: string; lat: number; lng: number; universities: readonly ItalianUniversity[] };
export type StudyRegion = (typeof REGION_INFO)[number] & { universities: readonly ItalianUniversity[]; cities: readonly StudyCity[] };

function citiesFor(universities: readonly ItalianUniversity[]): StudyCity[] {
  const byCity = new Map<string, ItalianUniversity[]>();
  for (const university of universities) byCity.set(university.city, [...(byCity.get(university.city) ?? []), university]);
  return [...byCity.entries()]
    .map(([name, list]) => ({ name, ...ITALIAN_UNIVERSITY_CITIES[name], universities: list }))
    .sort((a, b) => b.universities.length - a.universities.length || a.name.localeCompare(b.name));
}

export const regions: readonly StudyRegion[] = REGION_INFO.map((region) => {
  const universities = ITALIAN_UNIVERSITIES.filter((university) => university.region === region.murName);
  return { ...region, universities, cities: citiesFor(universities) };
});

// Every MUR university must belong to one of the regions above, so none is left off the destinations map.
const unmapped = ITALIAN_UNIVERSITIES.filter((university) => !REGION_INFO.some((region) => region.murName === university.region) || !ITALIAN_UNIVERSITY_CITIES[university.city]);
if (unmapped.length) throw new Error(`Universities missing a destinations region or city: ${unmapped.map((university) => university.name).join(", ")}`);
