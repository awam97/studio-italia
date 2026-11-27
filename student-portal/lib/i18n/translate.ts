import { ar } from "./ar";
import { intlLocale, type Locale } from "./config";

export type MessageKey = keyof typeof ar;
export type Vars = Record<string, string | number>;

const dictionaries: Record<Locale, Partial<Record<string, string>>> = { en: {}, ar };

function fill(template: string, vars?: Vars) {
  return vars ? template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match)) : template;
}

export type Translate = {
  /** Translates an English source string. Placeholders like {count} are filled from vars. */
  (key: MessageKey, vars?: Vars): string;
  /** For text that is only known at run time (a phase name, a nav label): translated when the dictionary has it, otherwise shown as is. */
  dynamic: (text: string, vars?: Vars) => string;
  locale: Locale;
  number: (value: number, options?: Intl.NumberFormatOptions) => string;
  date: (value: Date | string | number, options: Intl.DateTimeFormatOptions) => string;
};

export function createTranslator(locale: Locale): Translate {
  const dictionary = dictionaries[locale];
  const dynamic = (text: string, vars?: Vars) => fill(dictionary[text] ?? text, vars);
  const t = ((key: MessageKey, vars?: Vars) => dynamic(key, vars)) as Translate;
  t.dynamic = dynamic;
  t.locale = locale;
  t.number = (value, options) => new Intl.NumberFormat(intlLocale(locale), options).format(value);
  t.date = (value, options) => new Intl.DateTimeFormat(intlLocale(locale), options).format(value instanceof Date ? value : new Date(value));
  return t;
}
