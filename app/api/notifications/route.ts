import { NextResponse } from "next/server";
import { getUserNotifications } from "../../../lib/local-repository";
import { getSession } from "../../../lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  return NextResponse.json({ notifications: await getUserNotifications(session.userId) });
}
