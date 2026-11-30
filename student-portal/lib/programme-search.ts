// Word-based programme search shared by the top bar, the programme finder and the mobile app.
// The query is split into words; every word must appear (as the start of a word) somewhere in the
// programme: its Italian or English name, subject area, class code, cities or university. Common
// English subject words also match their Italian form, and a one-letter typo is forgiven in long words.

export const normaliseSearch = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const STOP_WORDS = new Set(["and", "of", "the", "in", "for", "to", "a", "an", "e", "ed", "di", "del", "della", "delle", "dei", "degli", "dello", "per", "la", "le", "il", "lo", "gli", "i", "al", "alla", "alle", "con", "da", "in", "su", "degree", "course", "courses", "corso", "laurea", "programme", "program", "programmes", "programs"]);

// English (and common short forms) → Italian stems used in Universitaly names.
const SYNONYMS: Record<string, string[]> = {
  engineering: ["ingegneria"], engineer: ["ingegneria"], medicine: ["medicina"], medical: ["medicina", "medic"], surgery: ["chirurgia"],
  law: ["giurisprudenza", "giurid", "diritto"], economics: ["economia", "economic"], economy: ["economia"], business: ["aziendal", "management", "impresa"],
  management: ["gestione", "management"], computer: ["informatica", "informatic", "computer"], computing: ["informatica"], informatics: ["informatica"],
  cs: ["informatica", "computer"], it: ["informatica"], ai: ["intelligenza", "artificial"], artificial: ["artificiale", "artificial"], intelligence: ["intelligenza", "intelligence"],
  data: ["dati", "data"], architecture: ["architettura"], design: ["design", "disegno"], psychology: ["psicologia", "psicolog"], nursing: ["infermieristica"],
  pharmacy: ["farmacia"], physics: ["fisica"], math: ["matematica"], maths: ["matematica"], mathematics: ["matematica"], chemistry: ["chimica"], biology: ["biologia", "biolog"],
  biotechnology: ["biotecnologie"], dentistry: ["odontoiatria"], dental: ["odontoiatria", "dentaria"], veterinary: ["veterinaria"], history: ["storia", "storic"],
  philosophy: ["filosofia", "filosof"], languages: ["lingue"], language: ["lingue", "lingua"], literature: ["letterature", "lettere"], political: ["politiche", "politic"],
  politics: ["politiche", "politica"], international: ["internazionali", "internazional"], relations: ["relazioni"], communication: ["comunicazione"], education: ["educazione", "formazione"],
  tourism: ["turismo"], agriculture: ["agraria", "agrarie"], food: ["alimentari", "alimentazione"], environmental: ["ambientale", "ambiente"], environment: ["ambiente"],
  civil: ["civile"], mechanical: ["meccanica"], electrical: ["elettrica"], electronic: ["elettronica"], electronics: ["elettronica"], aerospace: ["aerospaziale"],
  energy: ["energetica", "energia"], industrial: ["industriale"], physiotherapy: ["fisioterapia"], music: ["musica", "musicolog"], art: ["arte", "arti"], arts: ["arti", "arte"],
  fashion: ["moda"], finance: ["finanza"], marketing: ["marketing"], statistics: ["statistica"], sociology: ["sociologia"], geology: ["geologia", "geolog"],
  sport: ["sport", "motorie"], sports: ["sport", "motorie"], social: ["sociali", "social"], science: ["scienze", "science"], sciences: ["scienze", "sciences"], studies: ["studi"],
  english: ["inglese", "english"], cultural: ["culturali"], heritage: ["beni", "patrimonio"], translation: ["traduzione"], interpreting: ["interpretariato"],
};

export type SearchableProgramme = { name: string; nameEn?: string; field: string; classCode: string; cities: string[] };

/** The query words worth matching (accents and stop words removed). */
export function searchTerms(query: string) {
  return normaliseSearch(query).replace(/[^a-z0-9/]+/g, " ").split(" ").filter((word) => word && !STOP_WORDS.has(word));
}

function wordsOf(text: string) {
  return normaliseSearch(text).replace(/[^a-z0-9/]+/g, " ").split(" ").filter(Boolean);
}

function withinOneEdit(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** 3: whole word, 2: start of a word, 1: one typo; 0 when no word fits. */
function wordScore(term: string, words: string[], fuzzy: boolean) {
  let best = 0;
  for (const word of words) {
    if (word === term) return 3;
    if (word.startsWith(term)) best = Math.max(best, 2);
    else if (fuzzy && term.length >= 5 && [word, word.slice(0, term.length), word.slice(0, term.length + 1)].some((part) => withinOneEdit(term, part))) best = Math.max(best, 1);
  }
  return best;
}

/**
 * How well a programme fits the query: 0 when some word is missing, higher for matches in the
 * programme's own name and for the whole phrase. `extra` is text such as the university name.
 */
export function scoreProgramme(programme: SearchableProgramme, terms: string[], phrase: string, extra = "", fuzzy = true) {
  if (!terms.length) return 1;
  const nameWords = wordsOf(`${programme.name} ${programme.nameEn ?? ""}`);
  const otherWords = wordsOf(`${programme.field} ${programme.classCode} ${programme.cities.join(" ")} ${extra}`);
  let score = 0;
  for (const term of terms) {
    const options = [term, ...(SYNONYMS[term] ?? [])];
    let best = 0;
    for (const option of options) {
      best = Math.max(best, wordScore(option, nameWords, fuzzy) * 3, wordScore(option, otherWords, fuzzy));
      if (best === 9) break;
    }
    if (!best) return 0;
    score += best;
  }
  const name = normaliseSearch(programme.name);
  const english = normaliseSearch(programme.nameEn ?? "");
  if (phrase && (name.includes(phrase) || english.includes(phrase))) score += 10;
  if (phrase && (name.startsWith(phrase) || english.startsWith(phrase))) score += 5;
  return score;
}
