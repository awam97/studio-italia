import type { Metadata } from "next";
import AuthBrand from "../components/auth-brand";
import DeleteAccountButton from "./delete-account-button";
import { BASE_OPEN_GRAPH } from "../../lib/site";
import { getAuthenticatedSession } from "../../lib/session";
import { getTranslator } from "../../lib/i18n/server";

export const metadata: Metadata = {
  title: "Delete your account",
  description: "How to delete your Studio Italia account and the data it holds, in the app or on the web.",
  alternates: { canonical: "/delete-account" },
  openGraph: { ...BASE_OPEN_GRAPH, url: "/delete-account", title: "Delete your account · Studio Italia" },
};

// Public page for the Google Play "delete account" URL. Signed-in students can delete their account here;
// everyone else sees how to do it.
export default async function DeleteAccountPage() {
  const t = await getTranslator();
  const session = await getAuthenticatedSession();
  return (
    <main className="auth-page">
      <section className="auth-card privacy-card">
        <AuthBrand />
        <div className="auth-content">
          <span className="eyebrow">{t("Account")}</span>
          <h1>{t("Delete your Studio Italia account")}</h1>
          <h2>{t("In the app")}</h2>
          <p>{t("Tap your photo or initials at the top, then Delete account, and confirm.")}</p>
          <h2>{t("On the web")}</h2>
          <p>{t("Sign in at studioinitalia.net, open this page again and press Delete my account. If you forgot your password, use Forgot password on the sign-in page first.")}</p>
          <h2>{t("What is deleted")}</h2>
          <p>{t("Your profile and photo, applications, uploaded documents, messages, booked calls, payment records and notifications are deleted straight away and cannot be recovered. Receipts for card payments are kept by our payment processor, Stripe, for as long as tax law requires.")}</p>
          <p>{t("Advisor and administrator accounts are removed by the Studio Italia IT administrator.")}</p>
          {session?.role === "student" ? <DeleteAccountButton /> : session ? null : <p className="auth-switch"><a href="/login">{t("Sign in")}</a></p>}
          <p className="auth-switch"><a href="/privacy">{t("Privacy policy")}</a></p>
        </div>
      </section>
    </main>
  );
}
