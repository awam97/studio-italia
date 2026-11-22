import { NextResponse } from "next/server";
import { getUnreadMessageCount } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";

export async function GET() {
  const session = await requireSession();
  return NextResponse.json({ count: await getUnreadMessageCount(session.userId) });
}
