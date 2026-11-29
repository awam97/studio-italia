import type { Metadata } from "next";
import AuthBrand from "../components/auth-brand";
import { BASE_OPEN_GRAPH } from "../../lib/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Studio Italia stores and uses the data of students and advisors, including the Google account connection used for Google Meet calls.",
  alternates: { canonical: "/privacy" },
  openGraph: { ...BASE_OPEN_GRAPH, url: "/privacy", title: "Privacy policy · Studio Italia" },
};

// Public privacy notice. Google requires a privacy policy link on the OAuth
// consent screen used for "Connect Google Meet".
export default function PrivacyPage() {
  return (
    <main className="auth-page">
      <section className="auth-card privacy-card">
        <AuthBrand />
        <div className="auth-content">
          <span className="eyebrow">Privacy</span>
          <h1>How Studio Italia uses your data</h1>
          <p>Studio Italia is a portal where students and their advisors manage applications to Italian universities. We only use your information to run that service.</p>
          <h2>What we store</h2>
          <p>Your name, email, profile details, applications, the documents you upload, messages, payments and booked calls. Documents are stored privately and are only visible to you and your advisor.</p>
          <h2>Google account (advisors)</h2>
          <p>Advisors can connect a Google account so booked calls get a Google Meet link. The portal then reads your Google email address and creates, updates and deletes the events for calls booked through Studio Italia on your Google Calendar. It does not read or change any other events. The access token is stored encrypted, and you can disconnect at any time on the Calls page or in your Google account settings. Data from Google is used only for this and is never sold, shared for advertising, or used to train AI models.</p>
          <h2>Who sees it</h2>
          <p>Only you, your advisor and Studio Italia staff. We use service providers to host the portal, store files, send email and process payments, and they act on our behalf.</p>
          <h2>Mobile app</h2>
          <p>The Studio Italia app for Android and iOS uses the same account and stores the same data as the portal. It keeps your sign-in on the phone in encrypted storage, and only reads the photos or files you choose to upload. It has no ads, no analytics and no tracking.</p>
          <h2>How long we keep it</h2>
          <p>We keep your data while your account exists. Payment receipts are kept by our payment processor, Stripe, for as long as tax law requires.</p>
          <h2>Your choices</h2>
          <p>You can update your profile in the portal or the app. Students can delete their account and all its data at any time: in the app under Account, then Delete account, or on the web at <a href="/delete-account">studioinitalia.net/delete-account</a>. To ask for a copy of your data, contact your advisor.</p>
          <p className="auth-switch"><a href="/login">Back to sign in</a></p>
        </div>
      </section>
    </main>
  );
}
