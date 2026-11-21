"use client";

import { getStudyCountry, STUDY_CATALOG, STUDY_TYPES, UNIVERSITY_TYPE_LABELS, type StudyType } from "../../lib/study-catalog";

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
};

export default function StudyDetailsFields({ country, university, applicationDate, studyType, disabled = false, idPrefix = "study", onCountryChange, onUniversityChange, onApplicationDateChange, onStudyTypeChange }: StudyDetailsFieldsProps) {
  const universities = getStudyCountry(country)?.universities ?? [];
  const universityListId = `${idPrefix}-universities`;

  return <div className="study-details-fields">
    <label><span>Country</span><select value={country} required disabled={disabled} onChange={(event) => { onCountryChange(event.target.value); onUniversityChange(""); }}><option value="">Choose a country…</option>{STUDY_CATALOG.map((item) => <option value={item.country} key={item.country}>{item.country}</option>)}</select></label>
    <label><span>University</span><input type="search" list={universityListId} value={university} required disabled={disabled || !country} placeholder={country ? "Search universities…" : "Choose a country first"} onChange={(event) => onUniversityChange(event.target.value)} /><datalist id={universityListId}>{universities.map((item) => <option value={item.name} label={`${UNIVERSITY_TYPE_LABELS[item.type]} · ${item.region}`} key={item.name} />)}</datalist><small>{universities.length ? `Search all ${universities.length} universities in ${country}, public, private and online.` : "Search the universities available in the selected country."}</small></label>
    <label><span>Date of application</span><input type="date" value={applicationDate} required disabled={disabled} onChange={(event) => onApplicationDateChange(event.target.value)} /></label>
    <label><span>Type of study</span><select value={studyType} required disabled={disabled} onChange={(event) => onStudyTypeChange(event.target.value as StudyType)}><option value="">Choose a study type…</option>{STUDY_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label}</option>)}</select></label>
  </div>;
}
