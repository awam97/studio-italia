"use client";

import { useRouter } from "next/navigation";
import { ModalButton } from "../../components/compact-ui";
import { useToast } from "../../components/toast-provider";
import { useConfirm } from "../../components/confirm-provider";
import { useT } from "../../components/i18n-provider";
import type { MessageKey } from "../../../lib/i18n/translate";

type Connection = { googleEmail: string; needsReconnect: boolean } | null;

const notices: Record<string, { text: MessageKey; tone: "ok" | "error" }> = {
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
  const t = useT();
  const notice = status ? notices[status] : undefined;
  const label = !connection ? t("Connect Google Meet") : connection.needsReconnect ? t("Reconnect Google Meet") : t("Google Meet on");

  async function disconnect() {
    try {
      const response = await fetch("/api/advisor/google", { method: "DELETE" });
      if (response.ok) { showToast(t("Google account disconnected. Calls already booked keep their links.")); router.replace("/advisor/appointments"); router.refresh(); return; }
      showToast(t("Could not disconnect Google."), "error");
    } catch {
      showToast(t("Could not disconnect Google. Check your connection and try again."), "error");
    }
    return false;
  }

  return <ModalButton className={connection && !connection.needsReconnect ? "secondary-button" : "primary-button"} icon="video" label={label} title="Google Meet" openOnLoad={Boolean(notice)}>
    <div className="meet-connect">
      {notice ? <p className={`meet-notice ${notice.tone === "ok" ? "is-ok" : "is-error"}`} role="status">{t(notice.text)}{status === "connected" && added ? ` ${t("Upcoming calls that got a link too: {count}.", { count: added })}` : ""}</p> : null}
      {connection ? <>
        <p><strong dir="ltr">{connection.googleEmail}</strong><br /><span className="muted-line">{connection.needsReconnect ? t("Google stopped accepting the connection. Reconnect to keep adding Meet links.") : t("Each booked call is added to this Google Calendar with a Meet link. The student gets the link in the portal and by email.")}</span></p>
        <div className="meet-connect-actions">
          {connection.needsReconnect ? <a className="primary-button" href="/api/advisor/google/connect">{t("Reconnect")}</a> : null}
          <button className="secondary-button" type="button" onClick={() => void confirm({ title: t("Disconnect Google Meet?"), message: t("New calls will no longer get a Meet link from {email}. Calls already booked keep their links.", { email: connection.googleEmail }), confirmLabel: t("Disconnect"), busyLabel: t("Disconnecting…"), tone: "danger", icon: "video", action: disconnect })}>{t("Disconnect")}</button>
        </div>
      </> : <>
        <p className="muted-line">{t("Connect your Google account once. Every call a student books is then added to your Google Calendar with a Google Meet link, and the link is shared with the student. Free Gmail accounts work.")}</p>
        <div className="meet-connect-actions"><a className="primary-button" href="/api/advisor/google/connect">{t("Connect Google account")}</a></div>
      </>}
    </div>
  </ModalButton>;
}
