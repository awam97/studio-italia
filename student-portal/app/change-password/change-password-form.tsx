"use client";

import NewPasswordForm from "../components/new-password-form";

export default function ChangePasswordForm() {
  return <NewPasswordForm endpoint="/api/auth/change-password" submitLabel="Save and continue" onDone={(body) => { window.location.href = body.redirectTo ?? "/"; }} />;
}
