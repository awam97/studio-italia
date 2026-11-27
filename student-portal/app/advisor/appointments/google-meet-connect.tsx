"use client";

import { useRouter } from "next/navigation";
import { ModalButton } from "../../components/compact-ui";
import { useToast } from "../../components/toast-provider";
import { useConfirm } from "../../components/confirm-provider";

type Connection = { googleEmail: string; needsReconnect: boolean } | null;

const notices: Record<string, { text: string; tone: "ok" | "error" }> = {
  connected: { text: "Google account connected. New calls get a Google Meet link automatically.", tone: "ok" },
  denied: { text: "Google access was not allowed, so nothing changed.", tone: "error" },
  scope: { text: "Tick “See, edit, share and delete Google Calendar events” on Google's screen, or the portal cannot create Meet links.", tone: "error" },
  expired: { text: "That sign-in took too long or came from another tab. Please try again.", tone: "error" },
  failed: { text: "Google could not finish connecting. Please try again.", tone: "error" },
  "not-configured": { text: "Google Meet isn't set up for this portal yet. Ask the IT admin to add the Google OAuth keys.", tone: "error" },
};

/** The "Google Meet" button on Calls: connect, reconnect or disconnect the advisor's own Google account. */
export default function GoogleMeetConnect({ connection, status, added }: { connection: Connection; status?: string; added?: number }) {
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const notice = status ? notices[status] : undefined;
  const label = !connection ? "Connect Google Meet" : connection.needsReconnect ? "Reconnect Google Meet" : "Google Meet on";

  async function disconnect() {
    try {
      const response = await fetch("/api/advisor/google", { method: "DELETE" });
      if (response.ok) { showToast("Google account disconnected. Calls already booked keep their links."); router.replace("/advisor/appointments"); router.refresh(); return; }
      showToast("Could not disconnect Google.", "error");
    } catch {
      showToast("Could not disconnect Google. Check your connection and try again.", "error");
    }
    return false;
  }

  return <ModalButton className={connection && !connection.needsReconnect ? "secondary-button" : "primary-button"} icon="video" label={label} title="Google Meet" openOnLoad={Boolean(notice)}>
    <div className="meet-connect">
      {notice ? <p className={`meet-notice ${notice.tone === "ok" ? "is-ok" : "is-error"}`} role="status">{notice.text}{status === "connected" && added ? ` ${added} upcoming call${added === 1 ? "" : "s"} got a link too.` : ""}</p> : null}
      {connection ? <>
        <p><strong>{connection.googleEmail}</strong><br /><span className="muted-line">{connection.needsReconnect ? "Google stopped accepting the connection. Reconnect to keep adding Meet links." : "Each booked call is added to this Google Calendar with a Meet link. The student gets the link in the portal and by email."}</span></p>
        <div className="meet-connect-actions">
          {connection.needsReconnect ? <a className="primary-button" href="/api/advisor/google/connect">Reconnect</a> : null}
          <button className="secondary-button" type="button" onClick={() => void confirm({ title: "Disconnect Google Meet?", message: `New calls will no longer get a Meet link from ${connection.googleEmail}. Calls already booked keep their links.`, confirmLabel: "Disconnect", busyLabel: "Disconnecting…", tone: "danger", icon: "video", action: disconnect })}>Disconnect</button>
        </div>
      </> : <>
        <p className="muted-line">Connect your Google account once. Every call a student books is then added to your Google Calendar with a Google Meet link, and the link is shared with the student. Free Gmail accounts work.</p>
        <div className="meet-connect-actions"><a className="primary-button" href="/api/advisor/google/connect">Connect Google account</a></div>
      </>}
    </div>
  </ModalButton>;
}
