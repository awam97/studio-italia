import { NextResponse } from "next/server";
import { getPlatformActivity } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";

export async function GET() {
  await requireSession("it_admin");
  return NextResponse.json({ activity: await getPlatformActivity() }, { headers: { "Cache-Control": "no-store" } });
}
