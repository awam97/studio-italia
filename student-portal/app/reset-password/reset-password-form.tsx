"use client";

import { useState } from "react";
import NewPasswordForm from "../components/new-password-form";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  if (done) return <div className="auth-form auth-confirmation" role="status"><strong>Password updated</strong><p>You can now sign in with your new password.</p><a className="primary-button auth-link-button" href="/login">Sign in</a></div>;
  return <NewPasswordForm endpoint="/api/auth/reset-password" token={token} submitLabel="Save new password" onDone={() => setDone(true)} />;
}
