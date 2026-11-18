import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "../../../../lib/session";

export async function GET() {
  const session = await getAuthenticatedSession();
  return session ? NextResponse.json({ session }) : NextResponse.json({ session: null }, { status: 401 });
}
