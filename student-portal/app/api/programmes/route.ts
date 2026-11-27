import { NextResponse } from "next/server";
import { getProgrammeOptions } from "../../../lib/university-profiles";
import { ITALIAN_UNIVERSITIES } from "../../../lib/italian-universities";
import { requireSession } from "../../../lib/session";

/** The programmes one university offers on Universitaly, for the application form's programme picker. */
export async function GET(request: Request) {
  await requireSession();
  const university = new URL(request.url).searchParams.get("university") ?? "";
  if (!ITALIAN_UNIVERSITIES.some((item) => item.name === university)) return NextResponse.json({ error: "Unknown university" }, { status: 404 });
  return NextResponse.json({ programmes: getProgrammeOptions(university) }, { headers: { "Cache-Control": "private, max-age=3600" } });
}
