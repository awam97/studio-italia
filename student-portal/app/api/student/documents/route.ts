import { NextResponse } from "next/server";
import { getStudentOverview } from "../../../../lib/local-repository";

export async function GET() {
  const overview = await getStudentOverview("student-001");
  return NextResponse.json({ documents: overview?.documents ?? [] });
}
