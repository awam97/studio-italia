"use client";

import { CATEGORY_INFO, programmeCategory } from "../../lib/programme-categories";
import { useT } from "./i18n-provider";

/** A coloured subject icon for a programme, picked from its MUR degree class. */
export default function CategoryIcon({ classCode, size = 34 }: { classCode: string; size?: number }) {
  const t = useT();
  const info = CATEGORY_INFO[programmeCategory(classCode)];
  const label = t.dynamic(info.label);
  return <span className="category-icon" style={{ background: info.background, color: info.color, width: size, height: size }} title={label} role="img" aria-label={label}>
    <svg width={Math.round(size * 0.55)} height={Math.round(size * 0.55)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={info.icon} /></svg>
  </span>;
}
