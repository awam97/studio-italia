import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { refreshOfficialCalls } from "../../../../lib/official-calls";

// Vercel Cron calls this once a day (vercel.json) with "Authorization: Bearer <CRON_SECRET>".
export const maxDuration = 300;
export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await refreshOfficialCalls({ budgetMs: 270_000 });
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
