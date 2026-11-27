// National admission rules for 2026/27, shared by every university profile. Each item names its source.
// Review these every year: MUR publishes new dates for the semestre filtro, IMAT and the national tests each summer,
// and the visa procedures (Universitaly "Studenti stranieri") every two years.

export type GuideSource = { label: string; url: string };
export type GuideItem = { title: string; detail: string; source: GuideSource };

const UNIVERSITALY_INTERNATIONAL: GuideSource = { label: "Universitaly, procedures for international students 2026/27 and 2027/28", url: "https://www.universitaly.it/it/studenti-stranieri" };
const MUR_TESTS: GuideSource = { label: "MUR admission decrees 2026/27 (summarised by Testbusters)", url: "https://www.testbusters.it/blog/orientamento/date-test-ammissione-universita-2026" };
const SEMESTRE_FILTRO: GuideSource = { label: "Semestre filtro 2026/27 calendar (Futura)", url: "https://futura.study/blog/medicina/semestre-filtro-medicina-2026-come-funziona/" };
const IMAT: GuideSource = { label: "DM 1005 of 6 August 2026 on IMAT (Medcampus)", url: "https://medcampus.it/mednews/medicina-inglese-statale-imat-2026" };
const DSU_TOSCANA: GuideSource = { label: "DSU Toscana call 2026/27 (applies MUR DD 175 and 176 of 10 February 2026)", url: "https://www.dsu.toscana.it/" };

export const ENTRY_REQUIREMENTS: GuideItem[] = [
  { title: "Pre-enrolment on Universitaly", detail: "Students who need a study visa apply for pre-enrolment only through Universitaly, the free official MUR portal. The university checks the foreign qualification, then the embassy or consulate decides on the visa.", source: UNIVERSITALY_INTERNATIONAL },
  { title: "Visa deadline", detail: "Visa applications for bachelor's, master's and single-cycle degrees must reach the embassy or consulate by 30 November 2026 for 2026/27, and by 31 October 2027 for 2027/28. Each university can set an earlier date for its own courses.", source: UNIVERSITALY_INTERNATIONAL },
  { title: "Language of the course", detail: "Each course sets its own language requirement in its admission call, typically B1–B2 Italian for Italian-taught courses and B2 English (IELTS, TOEFL or similar) for English-taught ones.", source: UNIVERSITALY_INTERNATIONAL },
  { title: "Foreign qualifications", detail: "The university decides whether a foreign diploma or degree gives access to the course. Annex 1 of the circular lists the valid foreign school qualifications by country.", source: UNIVERSITALY_INTERNATIONAL },
];

export const SCHOLARSHIP_RULES: GuideItem[] = [
  { title: "Regional DSU scholarship", detail: "Each region's right-to-study (DSU) agency pays income-based scholarships and offers housing and meals. Tuscany's 2026/27 call, for example, sets ISEE ≤ €27,000 and ISPE ≤ €60,000. Students from outside Italy count as living away from home (fuori sede), the highest amount.", source: DSU_TOSCANA },
  { title: "Income from abroad", detail: "Non-EU students prove family income and assets with documents from their home country, translated into Italian and legalised (or apostilled). Self-declarations are not accepted. Students from the poorest countries on the MUR list only need a certificate from the Italian embassy.", source: DSU_TOSCANA },
  { title: "No-tax area", detail: "State universities waive tuition for students with ISEE up to the national no-tax-area limit and reduce it for incomes just above. The tuition section shows how many students paid nothing in 2024/25.", source: { label: "MUR USTAT, Contribuzione e interventi atenei 2025", url: "https://dati-ustat.mur.gov.it/dataset/2025-contribuzione-e-interventi-atenei" } },
];

export type AdmissionRoute = { label: string; detail: string; source: GuideSource };

const MEDICAL = new Set(["LM-41", "LM-46", "LM-42"]);

/** The national route for a limited-access programme, from its degree class and language. */
export function admissionRoute(programme: { classCode: string; language: string; access: string; nationalTest?: boolean }, universityType: string): AdmissionRoute | null {
  if (programme.access === "OPEN") return null;
  const english = programme.language === "EN";
  if (MEDICAL.has(programme.classCode) && universityType !== "PUBLIC") return { label: "University admission test", detail: "Private universities select medicine and dentistry students with their own test and calendar, outside the national semestre filtro and IMAT.", source: { label: "Universitaly course catalogue", url: "https://www.universitaly.it/it/cerca-corsi" } };
  if (MEDICAL.has(programme.classCode) && english && programme.classCode === "LM-42") return { label: "Limited places", detail: "English-taught veterinary medicine has national places but its own admission rules each year. Check the university's call.", source: { label: "Universitaly course catalogue", url: "https://www.universitaly.it/it/cerca-corsi" } };
  if (MEDICAL.has(programme.classCode)) return english
    ? { label: "IMAT", detail: "English-taught medicine and dentistry still use the IMAT. 2026/27: registration on Universitaly 26 August – 9 September 2026, test on 29 September 2026.", source: IMAT }
    : { label: "Semestre filtro", detail: "At state universities, Italian-taught medicine, dentistry and veterinary medicine start with an open first semester. 2026/27: enrolment 13 July – 3 August 2026, exams on 10 December 2026 and 11 January 2027, national ranking on 22 January 2027.", source: SEMESTRE_FILTRO };
  if (programme.classCode.startsWith("L/SNT")) return { label: "National health-professions test", detail: `Same day across Italy, each university runs its own call. 2026/27: ${english ? "17 September 2026 for English-taught courses" : "16 September 2026"}.`, source: MUR_TESTS };
  if (programme.classCode.startsWith("LM/SNT")) return { label: "National health-professions master's test", detail: `2026/27: ${english ? "7 October 2026 for English-taught courses" : "5 October 2026"}.`, source: MUR_TESTS };
  if (programme.classCode === "LM-85 bis") return { label: "National primary-education test", detail: "2026/27: 11 September 2026.", source: MUR_TESTS };
  if (programme.classCode === "LM-4 c.u." || (programme.nationalTest && programme.classCode === "L-17")) return { label: "Architecture test", detail: "Places are set nationally; each university holds its own test, by 30 September 2026 for 2026/27.", source: MUR_TESTS };
  if (programme.access === "LIMITED") return { label: "Limited places", detail: "The university sets the number of places and runs its own selection (often a CISIA TOLC test or a CV and interview for master's courses). Dates are in the course's admission call.", source: { label: "Universitaly course catalogue", url: "https://www.universitaly.it/it/cerca-corsi" } };
  return { label: "Entrance test", detail: "Applicants sit a test before enrolling, often a CISIA TOLC (TOLC-I for engineering, TOLC-E for economics). At many state universities a low score only adds catch-up coursework (OFA); at others the test is selective. The course's admission call says which.", source: { label: "Universitaly course catalogue", url: "https://www.universitaly.it/it/cerca-corsi" } };
}

/** Three short reminders for the programme panel, taken from ENTRY_REQUIREMENTS above. */
export function beforeYouApply(language: string): { text: string; source: GuideSource }[] {
  const languageLine = language === "EN" ? "Usually B2 English (IELTS, TOEFL or similar); the admission call sets it"
    : language === "IT" ? "Usually B1–B2 Italian; the admission call sets it"
    : "Italian and English level set by the admission call (usually B1–B2)";
  return [
    { text: "Pre-enrolment on Universitaly if you need a study visa", source: UNIVERSITALY_INTERNATIONAL },
    { text: languageLine, source: UNIVERSITALY_INTERNATIONAL },
    { text: "Visa application at the embassy by 30 November 2026", source: UNIVERSITALY_INTERNATIONAL },
  ];
}
