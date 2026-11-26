import { redirect } from "next/navigation";
import { getHomePath, requireSession } from "../../lib/session";
import ChangePasswordForm from "./change-password-form";
import PortalLogout from "../portal-logout";
import AuthBrand from "../components/auth-brand";

export const metadata = { title: "Choose your password · Studio Italia" };

export default async function ChangePasswordPage() {
  const session = await requireSession(undefined, { allowPasswordChange: true });
  if (!session.mustChangePassword) redirect(getHomePath(session.role));
  return (
    <main className="auth-page">
      <section className="auth-card">
        <AuthBrand />
        <div className="auth-content">
          <span className="eyebrow">First sign-in</span>
          <h1>Choose your own password</h1>
          <p>Your account was created with a temporary password. Set a new one to continue to the portal.</p>
          <ChangePasswordForm />
          <div className="auth-switch"><PortalLogout /></div>
        </div>
      </section>
    </main>
  );
}
