import { NextResponse } from "next/server";
import { getProgrammeOptions, getUniversityProfile } from "../../../../lib/university-profiles";
import { requireSession } from "../../../../lib/session";
import { getOfficialCalls, type OfficialCallsView } from "../../../../lib/official-calls";
import { getProgrammeCalls } from "../../../../lib/official-calls/programme-calls";

// One university's profile (programmes, fees, scholarships, housing, official calls) for the mobile app. `programmeLabels` maps each
// programme id to the label a student application stores when the student applies for it. `programmeCalls` holds a programme's own call by
// programme id; programmes without one use the generic call for their level in `officialCalls.admissions`.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  await requireSession();
  const profile = getUniversityProfile((await params).slug);
  if (!profile) return NextResponse.json({ error: "University not found" }, { status: 404 });
  const programmeLabels = Object.fromEntries(getProgrammeOptions(profile.university.name).map((option) => [option.id, option.label]));
  const official = await getOfficialCalls(profile.university);
  const view = (item: OfficialCallsView) => ({ source: { id: item.source.id, kind: item.source.kind, label: item.source.label, url: item.source.url }, checkedAt: item.checkedAt ?? null, changedAt: item.changedAt ?? null, ...item.data });
  const officialCalls = { admissions: official.admissions.map(view), scholarships: official.scholarships.map(view) };
  return NextResponse.json({ ...profile, programmeLabels, officialCalls, programmeCalls: getProgrammeCalls(profile.university.name) });
}
