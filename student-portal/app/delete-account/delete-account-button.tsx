"use client";

import { useConfirm } from "../components/confirm-provider";
import { useToast } from "../components/toast-provider";
import { useT } from "../components/i18n-provider";

export default function DeleteAccountButton() {
  const confirm = useConfirm();
  const { showToast } = useToast();
  const t = useT();

  async function remove() {
    await confirm({
      title: t("Delete your account?"),
      message: t("Your applications, documents, messages and calls will be deleted. This cannot be undone."),
      confirmLabel: t("Delete my account"),
      busyLabel: t("Deleting…"),
      tone: "danger",
      action: async () => {
        try {
          const response = await fetch("/api/profile", { method: "DELETE" });
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          if (!response.ok) { showToast(payload.error ?? t("Could not delete your account."), "error"); return false; }
          window.location.assign("/");
        } catch {
          showToast(t("Could not delete your account."), "error");
          return false;
        }
      },
    });
  }

  return <button type="button" className="danger-button delete-account-button" onClick={remove}>{t("Delete my account")}</button>;
}
