import { NextResponse } from "next/server";
import { ITALIAN_UNIVERSITIES, universitySlug } from "../../../lib/italian-universities";
import { getAdvisorStudents, getItAdminAdvisors } from "../../../lib/local-repository";
import { searchProgrammes } from "../../../lib/university-profiles";
import { searchTerms } from "../../../lib/programme-search";
import { requireSession } from "../../../lib/session";

export type SearchResult = { kind: "student" | "advisor" | "university" | "programme"; title: string; detail: string; href: string };

const normalise = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const typeLabel = { PUBLIC: "Public", PRIVATE: "Private", ONLINE: "Online" } as const;

export async function GET(request: Request) {
  const session = await requireSession();
  const query = normalise(new URL(request.url).searchParams.get("q")?.trim() ?? "").slice(0, 80);
  if (query.length < 2) return NextResponse.json({ results: [] });
  const base = "/advisor/destinations";
  const results: SearchResult[] = [];

  if (session.role === "advisor_admin") {
    const seen = new Set<string>();
    for (const entry of await getAdvisorStudents(session.userId)) {
      if (seen.has(entry.student.id)) continue;
      if (!normalise(`${entry.student.name} ${entry.student.email}`).includes(query)) continue;
      seen.add(entry.student.id);
      results.push({ kind: "student", title: entry.student.name, detail: `${entry.student.email} · ${entry.application.title}`, href: `/advisor/students/${encodeURIComponent(entry.student.id)}` });
      if (seen.size >= 5) break;
    }
  }
  if (session.role === "it_admin") {
    for (const advisor of (await getItAdminAdvisors()).filter((item) => normalise(`${item.name} ${item.email}`).includes(query)).slice(0, 5)) {
      results.push({ kind: "advisor", title: advisor.name, detail: advisor.email, href: `/it-admin/advisors/${encodeURIComponent(advisor.id)}` });
    }
    return NextResponse.json({ results }, { headers: { "cache-control": "no-store" } });
  }

  if (session.role === "student") return NextResponse.json({ results: [] }, { headers: { "cache-control": "no-store" } });

  const terms = searchTerms(query);
  for (const university of ITALIAN_UNIVERSITIES.filter((item) => { const text = normalise(`${item.name} ${item.city} ${item.region}`); return text.includes(query) || (terms.length > 0 && terms.every((term) => text.includes(term))); }).slice(0, 6)) {
    results.push({ kind: "university", title: university.name, detail: `${university.city} · ${university.region} · ${typeLabel[university.type]}`, href: `${base}/${universitySlug(university.name)}` });
  }
  for (const match of searchProgrammes(query, 6)) {
    results.push({ kind: "programme", title: match.programme.nameEn && normalise(match.programme.nameEn).includes(query) ? match.programme.nameEn : match.programme.name, detail: `${match.university.name} · ${match.programme.cities.join(", ")}`, href: `${base}/${universitySlug(match.university.name)}?programme=${encodeURIComponent(match.programme.id)}#programmes` });
  }
  return NextResponse.json({ results }, { headers: { "cache-control": "no-store" } });
}
