"use client";

import NewPasswordForm from "../components/new-password-form";
import { useT } from "../components/i18n-provider";

export default function ChangePasswordForm() {
  const t = useT();
  return <NewPasswordForm endpoint="/api/auth/change-password" submitLabel={t("Save and continue")} onDone={(body) => { window.location.href = body.redirectTo ?? "/"; }} />;
}
