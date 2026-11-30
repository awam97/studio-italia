import { NextResponse } from "next/server";
import { findProgrammes } from "../../../../lib/university-profiles";
import { requireSession } from "../../../../lib/session";

const LEVELS = new Set(["BACHELOR", "MASTER", "SINGLE_CYCLE"]);

// Programme search for the mobile app's Explore tab: every programme at every university that matches
// all words of the query (see lib/programme-search.ts), best match first, 20 per page.
export async function GET(request: Request) {
  await requireSession();
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, 80);
  const level = params.get("level") ?? "";
  const language = params.get("language") ?? "";
  const page = Number.parseInt(params.get("page") ?? "1", 10) || 1;
  if (q.length < 2) return NextResponse.json({ total: 0, page: 1, pages: 1, items: [] });
  const result = findProgrammes({ q, level: LEVELS.has(level) ? level : undefined, language: language === "EN" || language === "IT" ? language : undefined }, page);
  return NextResponse.json({
    total: result.total,
    page: result.page,
    pages: result.pages,
    items: result.items.map(({ programme, university, slug }) => ({
      id: programme.id, name: programme.name, nameEn: programme.nameEn ?? "", level: programme.level, years: programme.years, language: programme.language,
      access: programme.access, cities: programme.cities, field: programme.field, university, slug,
    })),
  }, { headers: { "Cache-Control": "private, max-age=600" } });
}
