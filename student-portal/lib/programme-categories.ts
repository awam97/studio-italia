// Groups the MUR degree classes (classi di laurea, e.g. L-31, LM-41) into broad subject categories,
// so each programme can show a coloured subject icon. Codes not listed fall back to "other".

export type ProgrammeCategory = "it" | "engineering" | "health" | "science" | "business" | "law" | "social" | "humanities" | "arts" | "architecture" | "education" | "sport" | "agriculture" | "other";

export const CATEGORY_INFO: Record<ProgrammeCategory, { label: string; color: string; background: string; icon: string }> = {
  it: { label: "Computer science and IT", color: "#1f5fb8", background: "#e3eefc", icon: "M3 5h18v11H3zM8 20h8M12 16v4M8 9l-2 2 2 2M16 9l2 2-2 2" },
  engineering: { label: "Engineering", color: "#b5530f", background: "#fdeadb", icon: "M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" },
  health: { label: "Medicine and health", color: "#c0283c", background: "#fde4e7", icon: "M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z" },
  science: { label: "Natural sciences and maths", color: "#0f7a6c", background: "#dcf3ef", icon: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 14h9" },
  business: { label: "Business and economics", color: "#8a5a00", background: "#fbefcf", icon: "M4 8h16v11H4zM9 8V5h6v3M4 13h16" },
  law: { label: "Law and politics", color: "#3d4db3", background: "#e6e9fb", icon: "M12 3v18M7 21h10M5 7h14M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z" },
  social: { label: "Psychology and social sciences", color: "#7a3fb0", background: "#f0e6fa", icon: "M5 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M13 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 20c0-3 3-5 6-5s6 2 6 5M12 20c0-3 3-5 6-5s4 1 4 3" },
  humanities: { label: "Humanities and languages", color: "#a33569", background: "#fae4ef", icon: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21a2 2 0 0 1 2-2h13v2H6M8 7h7" },
  arts: { label: "Arts, design and media", color: "#b0368f", background: "#f8e2f3", icon: "M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01" },
  architecture: { label: "Architecture and planning", color: "#7a5230", background: "#f2e8de", icon: "M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6" },
  education: { label: "Education", color: "#4d7a12", background: "#e9f4d9", icon: "M2 10l10-6 10 6-10 6zM6 12v5c3 2 9 2 12 0v-5" },
  sport: { label: "Sport sciences", color: "#0b6f8c", background: "#dcf0f6", icon: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" },
  agriculture: { label: "Agriculture, food and vet", color: "#2f7a33", background: "#e2f2e2", icon: "M5 19c0-8 5-13 14-14 0 9-5 14-13 14zM5 19l7-7" },
  other: { label: "Other", color: "#4a5a6e", background: "#eef2f6", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
};

const GROUPS: Record<Exclude<ProgrammeCategory, "other">, string[]> = {
  it: ["L-31", "L-8", "LM-18", "LM-32", "LM-66", "LM-43", "LM-Data", "LM-91", "LM-27", "LM-29", "LM-25"],
  engineering: ["L-7", "L-9", "L-23", "L-28", "L-P01", "L-P03", "LM-20", "LM-21", "LM-22", "LM-23", "LM-24", "LM-26", "LM-28", "LM-30", "LM-31", "LM-33", "LM-34", "LM-35", "LM-53", "LM-53.", "LM-72", "LM-44"],
  health: ["LM-41", "LM-46", "LM-13", "L-29", "LM-9", "LM-61", "L/SNT1", "L/SNT2", "L/SNT3", "L/SNT4", "LM/SNT1", "LM/SNT2", "LM/SNT3", "LM/SNT4"],
  science: ["L-2", "L-13", "L-27", "L-30", "L-32", "L-34", "L-35", "L-41", "L-", "LM-6", "LM-8", "LM-17", "LM-40", "LM-54", "LM-58", "LM-60", "LM-71", "LM-74", "LM-75", "LM-79", "LM-82", "LM"],
  business: ["L-15", "L-18", "L-33", "LM-16", "LM-49", "LM-56", "LM-76", "LM-77", "LM-83", "L/GASTR", "LM/GASTR"],
  law: ["L-14", "L-16", "L-36", "L-37", "L/DS", "LMG/01", "LM/SC-GIUR", "LM/DS", "LM-52", "LM-62", "LM-63", "LM-81", "LM-90"],
  social: ["L-6", "L-20", "L-24", "L-39", "L-40", "LM-1", "LM-19", "LM-51", "LM-55", "LM-59", "LM-80", "LM-87", "LM-88", "LM-92"],
  humanities: ["L-1", "L-5", "L-10", "L-11", "L-12", "L-42", "L-43", "LM-2", "LM-5", "LM-11", "LM-14", "LM-15", "LM-36", "LM-37", "LM-38", "LM-39", "LM-64", "LM-78", "LM-84", "LM-89", "LM-94", "LMR/02"],
  arts: ["L-3", "L-4", "LM-12", "LM-45", "LM-65"],
  architecture: ["L-17", "L-21", "LM-3", "LM-4", "LM-48"],
  education: ["L-19", "LM-50", "LM-57", "LM-85", "LM-93"],
  sport: ["L-22", "LM-47", "LM-67", "LM-68"],
  agriculture: ["L-25", "L-26", "L-38", "L-P02", "LM-7", "LM-42", "LM-69", "LM-70", "LM-73", "LM-86"],
};

const BY_CODE = new Map<string, ProgrammeCategory>();
for (const [category, codes] of Object.entries(GROUPS) as [ProgrammeCategory, string[]][]) for (const code of codes) BY_CODE.set(code, category);

/** The subject category for a degree class code, ignoring suffixes like "c.u." or "bis" and "Sc. Mat.". */
export function programmeCategory(classCode: string): ProgrammeCategory {
  const code = classCode.trim().split(/\s+/)[0];
  return BY_CODE.get(code) ?? BY_CODE.get(code.replace(/\.$/, "")) ?? "other";
}
