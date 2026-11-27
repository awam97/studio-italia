import { ITALIAN_UNIVERSITIES } from "./italian-universities";

export const STUDY_CATALOG = [
  { country: "Italy", universities: ITALIAN_UNIVERSITIES },
] as const;

export const UNIVERSITY_TYPE_LABELS = { PUBLIC: "Public", PRIVATE: "Private", ONLINE: "Private · online" } as const;

// English names used before the full MUR list was added. Applications saved with
// them stay valid, and new saves are stored under the official MUR name.
const LEGACY_UNIVERSITY_NAMES: Record<string, string> = {
  "Ca' Foscari University of Venice": "Università degli studi Ca' Foscari di Venezia",
  "Sapienza University of Rome": "Università degli studi di Roma La Sapienza",
  "University of Bologna": "Università degli Studi di Bologna",
  "University of Florence": "Università degli Studi di Firenze",
  "University of Milan": "Università degli Studi di Milano",
  "University of Naples Federico II": "Università degli studi di Napoli Federico II",
  "University of Padua": "Università degli Studi di Padova",
  "University of Pisa": "Università di Pisa",
  "University of Turin": "Università degli studi di Torino",
};

export function normalizeUniversityName(university: string) {
  return LEGACY_UNIVERSITY_NAMES[university] ?? university;
}

export const STUDY_TYPES = [
  { value: "COURSE", label: "Course" },
  { value: "BACHELOR", label: "Bachelor" },
  { value: "MASTER", label: "Master" },
  { value: "PHD", label: "PhD" },
] as const;

export type StudyType = (typeof STUDY_TYPES)[number]["value"];

export function getStudyCountry(country: string) {
  return STUDY_CATALOG.find((item) => item.country === country);
}

export function isValidStudyDetails(input: { country: string; university: string; applicationDate: string; studyType: string }) {
  const country = getStudyCountry(input.country);
  const date = new Date(`${input.applicationDate}T00:00:00.000Z`);
  const dateIsValid = /^\d{4}-\d{2}-\d{2}$/.test(input.applicationDate) && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === input.applicationDate;
  return Boolean(country && country.universities.some((item) => item.name === normalizeUniversityName(input.university)) && dateIsValid && STUDY_TYPES.some((type) => type.value === input.studyType));
}

export function parseStudyDetails(body: Record<string, unknown>) {
  const details = {
    country: typeof body.country === "string" ? body.country.trim() : "",
    university: normalizeUniversityName(typeof body.university === "string" ? body.university.trim() : ""),
    applicationDate: typeof body.applicationDate === "string" ? body.applicationDate.trim() : "",
    studyType: (typeof body.studyType === "string" ? body.studyType : "") as StudyType,
    programme: typeof body.programme === "string" && body.programme.trim() ? body.programme.trim().slice(0, 200) : undefined,
  };
  return isValidStudyDetails(details) ? details : null;
}
