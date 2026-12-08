export const STUDY_HISTORY_COUNTRIES = ["Algeria", "Egypt", "France", "Germany", "India", "Jordan", "Morocco", "Nigeria", "Pakistan", "Spain", "Tunisia", "Turkey", "United Kingdom", "United States", "Other"] as const;

export const UNIVERSITIES_BY_COUNTRY: Record<string, string[]> = {
  Algeria: ["University of Algiers", "University of Oran", "University of Constantine", "Other institution"],
  Egypt: ["Cairo University", "Alexandria University", "Ain Shams University", "Other institution"],
  France: ["Sorbonne University", "Université Paris Cité", "University of Lyon", "Other institution"],
  Germany: ["Technical University of Munich", "Heidelberg University", "Humboldt University of Berlin", "Other institution"],
  India: ["University of Delhi", "University of Mumbai", "Indian Institute of Technology", "Other institution"],
  Jordan: ["University of Jordan", "Jordan University of Science and Technology", "Other institution"],
  Morocco: ["Mohammed V University", "Hassan II University", "Ibn Tofail University", "Other institution"],
  Nigeria: ["University of Lagos", "University of Ibadan", "Ahmadu Bello University", "Other institution"],
  Pakistan: ["University of the Punjab", "University of Karachi", "Quaid-i-Azam University", "Other institution"],
  Spain: ["University of Barcelona", "Complutense University of Madrid", "University of Valencia", "Other institution"],
  Tunisia: ["University of Tunis", "University of Sfax", "University of Sousse", "Other institution"],
  Turkey: ["Istanbul University", "Ankara University", "Middle East Technical University", "Other institution"],
  "United Kingdom": ["University of London", "University of Manchester", "University of Birmingham", "Other institution"],
  "United States": ["Harvard University", "Columbia University", "University of California", "Other institution"],
  Other: ["Other institution"],
};

export const EDUCATION_LEVELS = ["High school", "Bachelor", "Master", "PhD", "Other"] as const;
export const LANGUAGE_CERTIFICATES = ["IELTS", "TOEFL", "Cambridge English", "Duolingo English Test", "Italian language certificate", "Other", "None"] as const;
