// Official pages that the scraper reads for calls for applications, deadlines, required documents and conditions.
// Each source is a stable landing page (not a yearly PDF): the scraper follows its links to the current calls.
// Add a source here and the next scheduled run picks it up. University names must match lib/italian-universities.ts.

export type OfficialSourceKind = "ADMISSION" | "SCHOLARSHIP";

export type OfficialSource = {
  /** Stable id, used as the database key. Never reuse an id for a different page. */
  id: string;
  kind: OfficialSourceKind;
  /** Short name shown next to the data, e.g. "Politecnico di Milano, students with a foreign degree". */
  label: string;
  url: string;
  /** The university the page belongs to. */
  university?: string;
  /** A regional DSU agency: its calls apply to every university in this region (MUR region name). */
  region?: string;
  /** Applies to every university (national calls such as the MAECI scholarships). */
  national?: boolean;
};

export const OFFICIAL_SOURCES: OfficialSource[] = [
  // Admissions: international and non-EU applicants
  { id: "polimi-bachelor", kind: "ADMISSION", university: "Politecnico di Milano", label: "Bachelor's, students with a foreign degree", url: "https://www.polimi.it/en/prospective-students/how-to-apply/admission-to-laurea-programmes/students-with-non-italian-qualification" },
  { id: "polimi-master", kind: "ADMISSION", university: "Politecnico di Milano", label: "Master's, application for international students", url: "https://www.polimi.it/en/prospective-students/how-to-apply/admission-to-laurea-magistrale/foreign-qualification/application" },
  { id: "unibo-bachelor", kind: "ADMISSION", university: "Università degli Studi di Bologna", label: "First and single-cycle degrees, applicants from non-EU countries", url: "https://www.unibo.it/en/study/enrolment-fees-and-other-procedures/degree-programmes/enrolling-in-first-cycle-and-single-cycle-degree-programmes/enrolling-in-a-first-cycle-or-single-cycle-degree-programme-if-you-come-from-a-non-eu-country" },
  { id: "unibo-master", kind: "ADMISSION", university: "Università degli Studi di Bologna", label: "Second-cycle degrees, applicants from non-EU countries", url: "https://www.unibo.it/en/study/enrolment-fees-and-other-procedures/degree-programmes/enrolling-in-second-cycle-degree-programmes/enrolling-in-a-second-cycle-degree-programme-if-you-come-from-a-non-eu-country" },
  { id: "unipd-english", kind: "ADMISSION", university: "Università degli Studi di Padova", label: "English-taught degrees, how to apply", url: "https://www.unipd.it/en/studiare-inglese-come-fare-domanda" },
  { id: "unipd-calls", kind: "ADMISSION", university: "Università degli Studi di Padova", label: "Calls for admission, foreign qualifications", url: "https://www.unipd.it/en/avvisi-ammissione-titoli-esteri" },
  { id: "sapienza", kind: "ADMISSION", university: "Università degli studi di Roma La Sapienza", label: "Applying as an international student", url: "https://www.uniroma1.it/en/en/admissions" },
  { id: "unimi", kind: "ADMISSION", university: "Università degli Studi di Milano", label: "Enrol in a programme, international students", url: "https://www.unimi.it/en/international/coming-abroad/enrol-programme/international-enrolment-degree-programmes" },
  { id: "polito-bachelor", kind: "ADMISSION", university: "Politecnico di Torino", label: "Bachelor's, students with a foreign qualification", url: "https://www.polito.it/en/education/applying-studying-graduating/admissions-and-enrolment/bachelor-s-degree-programmes/applicants-with-a-non-italian-qualification" },
  { id: "unito", kind: "ADMISSION", university: "Università degli studi di Torino", label: "International degree-seeking students", url: "https://en.unito.it/studying-unito/international-degree-seeking-students/application-international-students" },
  { id: "unipi-preenrolment", kind: "ADMISSION", university: "Università di Pisa", label: "Pre-enrolment on Universitaly, non-EU citizens", url: "https://www.unipi.it/en/education/registration/enrolment-and-registration/enrolment-for-international-students/pre-registration-on-universitaly/" },
  { id: "unipi-english-masters", kind: "ADMISSION", university: "Università di Pisa", label: "Master's degrees held in English", url: "https://www.unipi.it/en/education/registration/enrolment-and-registration/enrolment-for-international-students/masters-degree-held-in-english/" },
  { id: "unifi", kind: "ADMISSION", university: "Università degli Studi di Firenze", label: "Enrolment of non-EU students residing abroad", url: "https://www.unifi.it/en/study-us/your-learning-path/start-your-enrolment/international-students/pre-enrolment-and-study" },
  { id: "unina", kind: "ADMISSION", university: "Università degli studi di Napoli Federico II", label: "Admission of foreign students", url: "https://www.international.unina.it/education/admission-regulation/" },
  { id: "bocconi-bachelor", kind: "ADMISSION", university: "Università Commerciale Luigi Bocconi di Milano", label: "Bachelor's, timeline and selection", url: "https://www.unibocconi.it/en/applying-bocconi/bachelor-and-law-programs/application-and-admissions/admissions" },
  { id: "bocconi-master", kind: "ADMISSION", university: "Università Commerciale Luigi Bocconi di Milano", label: "Master of Science, admissions", url: "https://www.unibocconi.it/en/applying-bocconi/master-science-and-ma-programs/application-and-admissions/admissions" },
  { id: "unimib", kind: "ADMISSION", university: "Università degli studi di Milano-Bicocca", label: "Access with an international qualification", url: "https://en.unimib.it/study/information-international-students/access-students-international-qualification" },
  { id: "unipv", kind: "ADMISSION", university: "Università degli Studi di Pavia", label: "Non-EU prospective students", url: "https://en.unipv.it/en/education/bachelors-and-masters-degree-programs/after-admission/non-eu-prospective-students" },
  { id: "unicatt", kind: "ADMISSION", university: "Università Cattolica del \"Sacro Cuore\"", label: "International admissions timeline", url: "https://international.unicatt.it/ucscinternational-admission-and-tuition-application-timeline" },
  { id: "uniroma2", kind: "ADMISSION", university: "Università degli Studi di Roma Tor Vergata", label: "Application procedure", url: "https://web.uniroma2.it/en/contenuto/application_procedure" },
  { id: "unive", kind: "ADMISSION", university: "Università degli studi Ca' Foscari di Venezia", label: "Enrolment for non-European students who need a visa", url: "https://www.unive.it/pag/40976/" },
  { id: "unige", kind: "ADMISSION", university: "Università degli studi di Genova", label: "Enrolment, non-EU students residing abroad", url: "https://unige.it/en/iscrizione-studenti-non-eu-residenti-estero-con-titolo-studio-non-italiano" },
  { id: "unisi", kind: "ADMISSION", university: "Università degli Studi di Siena", label: "International admissions portal", url: "https://admission.unisi.it/?p=3003" },

  // Scholarships: regional DSU agencies (apply to every university in the region)
  { id: "dsu-emilia-romagna", kind: "SCHOLARSHIP", region: "Emilia-Romagna", label: "ER.GO, regional scholarships and housing", url: "https://www.er-go.it/international-students/benefits/focus-on-scholarship" },
  { id: "dsu-piemonte", kind: "SCHOLARSHIP", region: "Piemonte", label: "EDISU Piemonte, scholarships", url: "https://www.edisu.piemonte.it/borse-e-contributi/benefici-economici/borsa-di-studio" },
  { id: "dsu-lazio", kind: "SCHOLARSHIP", region: "Lazio", label: "DiSCo Lazio, scholarships", url: "https://laziodisco.it/bandi/bando-diritto-allo-studio-2026-2027/" },
  { id: "dsu-toscana", kind: "SCHOLARSHIP", region: "Toscana", label: "DSU Toscana, scholarship and housing call", url: "https://www.dsu.toscana.it/borsa-di-studio" },
  { id: "dsu-campania", kind: "SCHOLARSHIP", region: "Campania", label: "ADISURC Campania, scholarships", url: "https://www.adisurcampania.it/borse-di-studio/" },
  // Lombardy and Veneto: each university runs the regional DSU call for its own students
  { id: "dsu-polimi", kind: "SCHOLARSHIP", university: "Politecnico di Milano", label: "DSU and university scholarships", url: "https://www.polimi.it/en/prospective-students/how-much-does-it-cost/scholarships" },
  { id: "dsu-unimib", kind: "SCHOLARSHIP", university: "Università degli studi di Milano-Bicocca", label: "DSU right-to-study benefits", url: "https://www.unimib.it/studiare/servizi-studenti-e-laureati/diritto-allo-studio-contribuzione-studentesca-150-ore/benefici-diritto-allo-studio" },
  { id: "dsu-unipd", kind: "SCHOLARSHIP", university: "Università degli Studi di Padova", label: "Regional scholarships and housing", url: "https://www.unipd.it/servizi/supporto-studio/borse-premi-studio/borse-studio-alloggi-sussidi-straordinari" },

  // Scholarships: university programmes for international students
  { id: "unimi-international-scholarships", kind: "SCHOLARSHIP", university: "Università degli Studi di Milano", label: "International scholarships", url: "https://www.unimi.it/it/studiare/borse-premi-mense-e-alloggi/borse-di-studio-internazionali" },
  { id: "unipd-excellence", kind: "SCHOLARSHIP", university: "Università degli Studi di Padova", label: "Padua International Excellence Scholarship", url: "https://www.unipd.it/en/padua-international-excellence-scholarship-programme" },
  { id: "unipi-dsu", kind: "SCHOLARSHIP", university: "Università di Pisa", label: "DSU scholarship for international students", url: "https://www.unipi.it/didattica/iscrizioni/immatricolazioni-e-iscrizioni/iscrizioni-per-studenti-internazionali/borsa-di-studio-del-dsu/" },

  // Scholarships: national (Italian Ministry of Foreign Affairs)
  { id: "maeci-invest-your-talent", kind: "SCHOLARSHIP", national: true, label: "MAECI, Invest Your Talent in Italy", url: "https://investyourtalent.esteri.it/SitoIYT/EN/current-call" },
  { id: "maeci-study-in-italy", kind: "SCHOLARSHIP", national: true, label: "MAECI, Italian Government scholarships", url: "https://www.esteri.it/en/servizi-opportunita/opportunita/borse-di-studio/per-cittadini-stranieri/" },
];

export function getOfficialSource(id: string) {
  return OFFICIAL_SOURCES.find((source) => source.id === id);
}
