import { NextResponse } from "next/server";
import { requireSession } from "../../../../lib/session";
import { EDUCATION_LEVELS, LANGUAGE_CERTIFICATES, STUDY_HISTORY_COUNTRIES, universitiesForCountry } from "../../../../lib/study-history-catalog";

// The choices of the "Start a study application" intake form, for the mobile app (the website imports the catalog directly).
// Without ?country= it returns the countries, education levels and certificates; with it, that country's institutions.
export async function GET(request: Request) {
  await requireSession("student");
  const country = new URL(request.url).searchParams.get("country")?.trim() ?? "";
  const headers = { "cache-control": "private, max-age=86400" };
  if (country) {
    if (!STUDY_HISTORY_COUNTRIES.includes(country)) return NextResponse.json({ error: "Unknown country" }, { status: 400 });
    return NextResponse.json({ universities: universitiesForCountry(country) }, { headers });
  }
  return NextResponse.json({ countries: STUDY_HISTORY_COUNTRIES, educationLevels: EDUCATION_LEVELS, languageCertificates: LANGUAGE_CERTIFICATES }, { headers });
}
