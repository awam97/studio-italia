import { NextResponse } from "next/server";
import { getProgrammeOptions, getUniversityProfile } from "../../../../lib/university-profiles";
import { requireSession } from "../../../../lib/session";

// One university's profile (programmes, fees, scholarships, housing) for the mobile app. `programmeLabels` maps each
// programme id to the label a student application stores when the student applies for it.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  await requireSession();
  const profile = getUniversityProfile((await params).slug);
  if (!profile) return NextResponse.json({ error: "University not found" }, { status: 404 });
  const programmeLabels = Object.fromEntries(getProgrammeOptions(profile.university.name).map((option) => [option.id, option.label]));
  return NextResponse.json({ ...profile, programmeLabels });
}
