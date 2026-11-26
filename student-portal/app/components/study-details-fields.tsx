"use client";

import { useId, useMemo, useState } from "react";
import { getStudyCountry, STUDY_CATALOG, STUDY_TYPES, type StudyType } from "../../lib/study-catalog";

type StudyDetailsFieldsProps = {
  country: string;
  university: string;
  applicationDate: string;
  studyType: string;
  disabled?: boolean;
  idPrefix?: string;
  onCountryChange: (value: string) => void;
  onUniversityChange: (value: string) => void;
  onApplicationDateChange: (value: string) => void;
  onStudyTypeChange: (value: StudyType) => void;
  /** Rendered between the university and date fields (the new application form puts the name there). */
  children?: React.ReactNode;
};

const typeChip = { PUBLIC: "Public", PRIVATE: "Private", ONLINE: "Online" } as const;
const normalise = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function UniversityCombobox({ id, value, disabled, universities, onChange }: { id: string; value: string; disabled: boolean; universities: ReadonlyArray<{ name: string; city: string; region: string; type: keyof typeof typeChip }>; onChange: (value: string) => void }) {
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
      placeholder="Search by name, city or region"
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
        <span><strong>{item.name}</strong><small>{item.city} · {item.region}</small></span>
        <span className={`chip ${item.type === "PUBLIC" ? "chip-blue" : "chip-grey"}`}>{typeChip[item.type]}</span>
      </li>)}
    </ul> : null}
  </div>;
}

export default function StudyDetailsFields({ country, university, applicationDate, studyType, disabled = false, idPrefix = "study", onCountryChange, onUniversityChange, onApplicationDateChange, onStudyTypeChange, children }: StudyDetailsFieldsProps) {
  const universities = getStudyCountry(country)?.universities ?? [];
  const universityId = `${idPrefix}-universities`;
  const typeGroup = useId();
  const onlyCountry = STUDY_CATALOG.length === 1 ? STUDY_CATALOG[0].country : null;

  return <div className="study-details-fields">
    <fieldset className="field-label study-type-field" disabled={disabled}>
      <legend>Type of study</legend>
      <div className="segmented-full" role="radiogroup" aria-label="Type of study">
        {STUDY_TYPES.map((type) => <label key={type.value} className={studyType === type.value ? "active" : ""}><input type="radio" name={typeGroup} value={type.value} checked={studyType === type.value} required onChange={() => onStudyTypeChange(type.value)} />{type.label}</label>)}
      </div>
    </fieldset>
    <div className="study-details-row">
      {onlyCountry ? <div className="field-label"><span>Country</span><div className="country-fixed"><span className="chip chip-blue">{onlyCountry}</span><small>The only country for now</small></div></div>
        : <label className="field-label"><span>Country</span><select value={country} required disabled={disabled} onChange={(event) => { onCountryChange(event.target.value); onUniversityChange(""); }}><option value="">Choose a country…</option>{STUDY_CATALOG.map((item) => <option value={item.country} key={item.country}>{item.country}</option>)}</select></label>}
      <div className="field-label"><label htmlFor={universityId}>University</label><UniversityCombobox id={universityId} value={university} disabled={disabled || !country} universities={universities} onChange={onUniversityChange} /><small className="field-hint">All {universities.length} MUR universities in {country || "Italy"}: public, private and online.</small></div>
    </div>
    <div className="study-details-row">
      {children}
      <label className="field-label"><span>Date of application</span><input type="date" value={applicationDate} required disabled={disabled} onChange={(event) => onApplicationDateChange(event.target.value)} /></label>
    </div>
  </div>;
}
