import { NextResponse } from "next/server";
import { getStudentOverview } from "../../../../lib/local-repository";

export async function GET() {
  const overview = await getStudentOverview("student-001");

  if (!overview) {
    return NextResponse.json({ error: "Student application not found" }, { status: 404 });
  }

  return NextResponse.json(overview);
}
