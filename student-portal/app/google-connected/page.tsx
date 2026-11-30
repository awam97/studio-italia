import type { Metadata } from "next";
import AuthBrand from "../components/auth-brand";
import { getTranslator } from "../../lib/i18n/server";
import type { MessageKey } from "../../lib/i18n/translate";

export const metadata: Metadata = { title: "Google account", robots: { index: false, follow: false } };

const notices: Record<string, { title: MessageKey; text: MessageKey }> = {
  connected: { title: "Google account connected", text: "New calls get a Google Meet link automatically." },
  denied: { title: "Google account not connected", text: "Google access was not allowed, so nothing changed." },
  scope: { title: "Google account not connected", text: "Tick “See, edit, share and delete Google Calendar events” on Google's screen, or the portal cannot create Meet links." },
  expired: { title: "Google account not connected", text: "That link has expired. Go back to the app and tap Connect Google account again." },
  failed: { title: "Google account not connected", text: "Google could not finish connecting. Please try again." },
  "not-configured": { title: "Google account not connected", text: "Google Meet isn't set up for this portal yet. Ask the IT admin to add the Google OAuth keys." },
};

// Where the phone's browser lands after "Connect Google account" in the mobile app.
export default async function GoogleConnectedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = await getTranslator();
  const params = await searchParams;
  const status = typeof params.google === "string" ? params.google : "failed";
  const notice = notices[status] ?? notices.failed;
  return (
    <main className="auth-page">
      <section className="auth-card privacy-card">
        <AuthBrand />
        <div className="auth-content">
          <h1>{t(notice.title)}</h1>
          <p>{t(notice.text)}</p>
          <p><strong>{t("You can close this page and go back to the Studio Italia app.")}</strong></p>
        </div>
      </section>
    </main>
  );
}
