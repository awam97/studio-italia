export const STUDY_CATALOG = [
  {
    country: "Italy",
    universities: [
      "Ca' Foscari University of Venice",
      "Politecnico di Milano",
      "Sapienza University of Rome",
      "University of Bologna",
      "University of Florence",
      "University of Milan",
      "University of Naples Federico II",
      "University of Padua",
      "University of Pisa",
      "University of Turin",
    ],
  },
] as const;

export const STUDY_TYPES = [
  { value: "COURSE", label: "Course" },
  { value: "BACHELOR", label: "Bachelor" },
  { value: "MASTER", label: "Master" },
  { value: "PHD", label: "PHD" },
] as const;

export type StudyType = (typeof STUDY_TYPES)[number]["value"];

export function getStudyCountry(country: string) {
  return STUDY_CATALOG.find((item) => item.country === country);
}

export function isValidStudyDetails(input: { country: string; university: string; applicationDate: string; studyType: string }) {
  const country = getStudyCountry(input.country);
  const date = new Date(`${input.applicationDate}T00:00:00.000Z`);
  const dateIsValid = /^\d{4}-\d{2}-\d{2}$/.test(input.applicationDate) && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === input.applicationDate;
  return Boolean(country && country.universities.includes(input.university as (typeof country.universities)[number]) && dateIsValid && STUDY_TYPES.some((type) => type.value === input.studyType));
}

export function parseStudyDetails(body: Record<string, unknown>) {
  const details = {
    country: typeof body.country === "string" ? body.country.trim() : "",
    university: typeof body.university === "string" ? body.university.trim() : "",
    applicationDate: typeof body.applicationDate === "string" ? body.applicationDate.trim() : "",
    studyType: (typeof body.studyType === "string" ? body.studyType : "") as StudyType,
  };
  return isValidStudyDetails(details) ? details : null;
}
