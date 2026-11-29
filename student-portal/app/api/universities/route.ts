import { NextResponse } from "next/server";
import { ITALIAN_UNIVERSITIES, universitySlug } from "../../../lib/italian-universities";
import { getProgrammeSummaries } from "../../../lib/university-profiles";
import { requireSession } from "../../../lib/session";

// Every Italian university with its programme counts, for the mobile app's university list.
export async function GET() {
  await requireSession();
  const summaries = getProgrammeSummaries();
  return NextResponse.json({ universities: ITALIAN_UNIVERSITIES.map((university) => ({ slug: universitySlug(university.name), name: university.name, city: university.city, region: university.region, type: university.type, programmes: summaries[university.name]?.total ?? 0, english: summaries[university.name]?.english ?? 0 })) });
}
