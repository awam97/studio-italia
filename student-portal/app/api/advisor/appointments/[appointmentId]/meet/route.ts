import { NextResponse } from "next/server";
import { addMeetLinkToCall } from "../../../../../../lib/appointment-meet";
import { getGoogleConnection } from "../../../../../../lib/google-calendar";
import { getAdvisorWorkspace } from "../../../../../../lib/local-repository";
import { requireSession } from "../../../../../../lib/session";
import { isSameOrigin } from "../../../../../../lib/security";

// Adds a Google Meet link to one of the advisor's upcoming calls (for example
// when Google was briefly unavailable at booking time).
export async function POST(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { appointmentId } = await context.params;
  const workspace = await getAdvisorWorkspace(session.userId);
  if (!workspace.upcomingAppointments.some((appointment) => appointment.id === appointmentId)) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
  const connection = await getGoogleConnection(session.userId);
  if (!connection || connection.needsReconnect) return NextResponse.json({ error: "Connect your Google account first" }, { status: 409 });
  const meetingUrl = await addMeetLinkToCall(appointmentId);
  if (!meetingUrl) return NextResponse.json({ error: "Google could not create the Meet link. Try again in a minute." }, { status: 502 });
  return NextResponse.json({ meetingUrl });
}
