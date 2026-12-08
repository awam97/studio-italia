import universitiesWorldwide from "./data/universities-worldwide.json";

type WorldwideUniversity = { country: string; university: string; website: string };
const worldwide = universitiesWorldwide as WorldwideUniversity[];
const displayNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryCodes = new Map<string, string>();
for (const item of worldwide) {
  const name = displayNames.of(item.country);
  if (name) countryCodes.set(name, item.country);
}

export const STUDY_HISTORY_COUNTRIES = "Afghanistan,Albania,Algeria,Andorra,Angola,Argentina,Armenia,Australia,Austria,Azerbaijan,Bahrain,Bangladesh,Belarus,Belgium,Bolivia,Bosnia and Herzegovina,Brazil,Bulgaria,Cameroon,Canada,Chile,China,Colombia,Costa Rica,Croatia,Cyprus,Czech Republic,Denmark,Dominican Republic,Ecuador,Egypt,Estonia,Ethiopia,Finland,France,Georgia,Germany,Ghana,Greece,Hungary,Iceland,India,Indonesia,Iraq,Ireland,Israel,Italy,Japan,Jordan,Kazakhstan,Kenya,Kosovo,Latvia,Lebanon,Libya,Liechtenstein,Lithuania,Luxembourg,Malaysia,Malta,Mexico,Moldova,Monaco,Mongolia,Montenegro,Morocco,Netherlands,New Zealand,Nigeria,North Macedonia,Norway,Oman,Pakistan,Palestine,Peru,Philippines,Poland,Portugal,Qatar,Romania,Russia,Saudi Arabia,Senegal,Serbia,Singapore,Slovakia,Slovenia,South Africa,South Korea,Spain,Sri Lanka,Sudan,Sweden,Switzerland,Syria,Taiwan,Tanzania,Thailand,Tunisia,Turkey,Ukraine,United Arab Emirates,United Kingdom,United States,Uruguay,Uzbekistan,Venezuela,Vietnam,Yemen,Zambia,Zimbabwe,Other".split(",");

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

export function universitiesForCountry(country: string) {
  const code = countryCodes.get(country);
  const names = code ? worldwide.filter((item) => item.country === code).map((item) => item.university) : UNIVERSITIES_BY_COUNTRY[country] ?? [];
  return [...new Set([...names, "Other institution"])].sort((a, b) => a.localeCompare(b));
}

export const EDUCATION_LEVELS = ["High school", "Bachelor", "Master", "PhD", "Other"] as const;
export const LANGUAGE_CERTIFICATES = ["IELTS", "TOEFL", "Cambridge English", "Duolingo English Test", "Italian language certificate", "Other", "None"] as const;
