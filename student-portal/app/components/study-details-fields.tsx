"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { getStudyCountry, STUDY_CATALOG, STUDY_TYPES, type StudyType } from "../../lib/study-catalog";
import type { ProgrammeOption } from "../../lib/university-profiles";
import CategoryIcon from "./programme-category";
import { useT } from "./i18n-provider";

type StudyDetailsFieldsProps = {
  country: string;
  university: string;
  applicationDate: string;
  studyType: string;
  /** The programme label; leave out (with onProgrammeChange) to hide the programme picker. */
  programme?: string;
  disabled?: boolean;
  idPrefix?: string;
  onCountryChange: (value: string) => void;
  onUniversityChange: (value: string) => void;
  onApplicationDateChange: (value: string) => void;
  onStudyTypeChange: (value: StudyType) => void;
  onProgrammeChange?: (value: string, option?: ProgrammeOption) => void;
  /** Rendered between the university and date fields (the new application form puts the name there). */
  children?: React.ReactNode;
};

const typeChip = { PUBLIC: "Public", PRIVATE: "Private", ONLINE: "Online" } as const;
const normalise = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function UniversityCombobox({ id, value, disabled, universities, onChange }: { id: string; value: string; disabled: boolean; universities: ReadonlyArray<{ name: string; city: string; region: string; type: keyof typeof typeChip }>; onChange: (value: string) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const listId = `${id}-options`;
  const matches = useMemo(() => {
    const query = normalise(value.trim());
    const list = query ? universities.filter((item) => normalise(`${item.name} ${item.city} ${item.region}`).includes(query)) : universities;
    return list.slice(0, 8);
  }, [universities, value]);
  const exact = universities.some((item) => item.name === value);
  const choose = (name: string) => { onChange(name); setOpen(false); };

  return <div className="university-combobox">
    <input
      id={id}
      type="search"
      role="combobox"
      aria-expanded={open && matches.length > 0}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-activedescendant={open && matches[highlight] ? `${listId}-${highlight}` : undefined}
      autoComplete="off"
      value={value}
      required
      disabled={disabled}
      placeholder={t("Search by name, city or region")}
      onFocus={() => setOpen(true)}
      onBlur={() => window.setTimeout(() => setOpen(false), 120)}
      onChange={(event) => { onChange(event.target.value); setOpen(true); setHighlight(0); }}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); setHighlight((current) => Math.min(current + 1, matches.length - 1)); }
        else if (event.key === "ArrowUp") { event.preventDefault(); setHighlight((current) => Math.max(current - 1, 0)); }
        else if (event.key === "Enter" && open && matches[highlight] && !exact) { event.preventDefault(); choose(matches[highlight].name); }
        else if (event.key === "Escape") setOpen(false);
      }}
    />
    {open && matches.length ? <ul className="university-options" id={listId} role="listbox">
      {matches.map((item, index) => <li id={`${listId}-${index}`} role="option" aria-selected={index === highlight} className={index === highlight ? "is-active" : ""} key={item.name} onMouseDown={(event) => { event.preventDefault(); choose(item.name); }} onMouseEnter={() => setHighlight(index)}>
        <span><strong>{item.name}</strong><small>{item.city} · {t.dynamic(item.region)}</small></span>
        <span className={`chip ${item.type === "PUBLIC" ? "chip-blue" : "chip-grey"}`}>{t(typeChip[item.type])}</span>
      </li>)}
    </ul> : null}
  </div>;
}

const LEVEL_SHORT = { BACHELOR: "Bachelor's", MASTER: "Master's", SINGLE_CYCLE: "Single-cycle" } as const;
/** Universitaly lists degree programmes only, so the picker shows for bachelor's and master's applications. */
const LEVELS_FOR_TYPE: Partial<Record<string, ProgrammeOption["level"][]>> = { BACHELOR: ["BACHELOR"], MASTER: ["MASTER", "SINGLE_CYCLE"] };
const programmeCache = new Map<string, Promise<ProgrammeOption[]>>();
function loadProgrammes(university: string) {
  if (!programmeCache.has(university)) {
    programmeCache.set(university, fetch(`/api/programmes?university=${encodeURIComponent(university)}`).then((response) => response.ok ? response.json() : { programmes: [] }).then((body: { programmes?: ProgrammeOption[] }) => body.programmes ?? []).catch(() => { programmeCache.delete(university); return []; }));
  }
  return programmeCache.get(university)!;
}

function ProgrammeCombobox({ id, university, studyType, value, disabled, onChange }: { id: string; university: string; studyType: string; value: string; disabled: boolean; onChange: (value: string, option?: ProgrammeOption) => void }) {
  const t = useT();
  const [loaded, setLoaded] = useState<{ university: string; list: ProgrammeOption[] } | null>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const listId = `${id}-options`;
  useEffect(() => {
    let live = true;
    if (university) loadProgrammes(university).then((list) => { if (live) setLoaded({ university, list }); });
    return () => { live = false; };
  }, [university]);
  const all = loaded?.university === university ? loaded.list : null;
  const levels = LEVELS_FOR_TYPE[studyType];
  const forType = useMemo(() => all ? (levels ? all.filter((item) => levels.includes(item.level)) : all) : [], [all, levels]);
  const text = query ?? value;
  const matches = useMemo(() => {
    const term = normalise(text.trim());
    const list = term && text !== value ? forType.filter((item) => normalise(`${item.label} ${item.nameEn ?? ""} ${item.classCode} ${item.cities.join(" ")}`).includes(term)) : forType;
    return list.slice(0, 60);
  }, [forType, text, value]);
  const choose = (item: ProgrammeOption) => { onChange(item.label, item); setQuery(null); setOpen(false); };
  const loading = Boolean(university) && !all;
  const countLine = studyType === "BACHELOR" ? "{count} bachelor's programmes at this university on Universitaly. Optional." : studyType === "MASTER" ? "{count} master's programmes at this university on Universitaly. Optional." : "{count} programmes at this university on Universitaly. Optional.";
  const hint = !university ? t("Choose a university first.") : loading ? t("Loading programmes…") : forType.length ? t(countLine, { count: t.number(forType.length) }) : all?.length ? t("No programmes of this type here. Pick another type of study, or leave this empty.") : t("This university lists no bachelor's or master's programmes on Universitaly.");

  return <>
    <div className="university-combobox">
      <input
        id={id}
        type="search"
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[highlight] ? `${listId}-${highlight}` : undefined}
        autoComplete="off"
        value={text}
        disabled={disabled || !university || !forType.length}
        placeholder={forType.length ? t("Search by name, subject or city") : t("No programme to choose")}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => { setOpen(false); if (query !== null) { if (!query.trim()) onChange(""); setQuery(null); } }, 120)}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); setHighlight(0); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); setHighlight((current) => Math.min(current + 1, matches.length - 1)); }
          else if (event.key === "ArrowUp") { event.preventDefault(); setHighlight((current) => Math.max(current - 1, 0)); }
          else if (event.key === "Enter" && open && matches[highlight]) { event.preventDefault(); choose(matches[highlight]); }
          else if (event.key === "Escape") setOpen(false);
        }}
      />
      {open && matches.length ? <ul className="university-options programme-options" id={listId} role="listbox">
        {matches.map((item, index) => <li id={`${listId}-${index}`} role="option" aria-selected={item.label === value} className={index === highlight ? "is-active" : ""} key={item.id} onMouseDown={(event) => { event.preventDefault(); choose(item); }} onMouseEnter={() => setHighlight(index)}>
          <CategoryIcon classCode={item.classCode} size={28} />
          <span><strong>{item.label}</strong>{item.nameEn && item.nameEn !== item.name ? <small>{item.nameEn}</small> : null}<small>{t(LEVEL_SHORT[item.level])} · {t("{count} yrs", { count: item.years })} · {item.online ? t("Online") : item.cities.join(t("list separator"))}{item.language !== "IT" ? ` · ${item.language === "EN" ? t("English") : t("IT + EN")}` : ""}</small></span>
        </li>)}
      </ul> : null}
    </div>
    <small className="field-hint">{hint}</small>
  </>;
}

export default function StudyDetailsFields({ country, university, applicationDate, studyType, programme, disabled = false, idPrefix = "study", onCountryChange, onUniversityChange, onApplicationDateChange, onStudyTypeChange, onProgrammeChange, children }: StudyDetailsFieldsProps) {
  const universities = getStudyCountry(country)?.universities ?? [];
  const universityId = `${idPrefix}-universities`;
  const programmeId = `${idPrefix}-programme`;
  const exactUniversity = universities.some((item) => item.name === university) ? university : "";
  const showProgramme = onProgrammeChange && programme !== undefined && studyType !== "COURSE" && studyType !== "PHD";
  const typeGroup = useId();
  const onlyCountry = STUDY_CATALOG.length === 1 ? STUDY_CATALOG[0].country : null;
  const t = useT();

  return <div className="study-details-fields">
    <fieldset className="field-label study-type-field" disabled={disabled}>
      <legend>{t("Type of study")}</legend>
      <div className="segmented-full" role="radiogroup" aria-label={t("Type of study")}>
        {STUDY_TYPES.map((type) => <label key={type.value} className={studyType === type.value ? "active" : ""}><input type="radio" name={typeGroup} value={type.value} checked={studyType === type.value} required onChange={() => onStudyTypeChange(type.value)} />{t.dynamic(type.label)}</label>)}
      </div>
    </fieldset>
    <div className="study-details-row">
      {onlyCountry ? <div className="field-label"><span>{t("Country")}</span><div className="country-fixed"><span className="chip chip-blue">{t.dynamic(onlyCountry)}</span><small>{t("The only country for now")}</small></div></div>
        : <label className="field-label"><span>{t("Country")}</span><select value={country} required disabled={disabled} onChange={(event) => { onCountryChange(event.target.value); onUniversityChange(""); }}><option value="">{t("Choose a country…")}</option>{STUDY_CATALOG.map((item) => <option value={item.country} key={item.country}>{t.dynamic(item.country)}</option>)}</select></label>}
      <div className="field-label"><label htmlFor={universityId}>{t("University")}</label><UniversityCombobox id={universityId} value={university} disabled={disabled || !country} universities={universities} onChange={onUniversityChange} /><small className="field-hint">{t("All {count} MUR universities in {country}: public, private and online.", { count: universities.length, country: t.dynamic(country || "Italy") })}</small></div>
    </div>
    {showProgramme ? <div className="field-label"><label htmlFor={programmeId}>{t("Programme")}</label><ProgrammeCombobox id={programmeId} university={exactUniversity} studyType={studyType} value={programme ?? ""} disabled={disabled} onChange={onProgrammeChange!} /></div> : null}
    <div className="study-details-row">
      {children}
      <label className="field-label"><span>{t("Date of application")}</span><input type="date" value={applicationDate} required disabled={disabled} onChange={(event) => onApplicationDateChange(event.target.value)} /></label>
    </div>
  </div>;
}
