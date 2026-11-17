import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    service: "studio-italia-student-portal",
    status: "ok",
    phase: "database-foundation",
  });
}
