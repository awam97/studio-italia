"use client";

import { useRouter } from "next/navigation";
import { useToast } from "../../components/toast-provider";
import { useConfirm } from "../../components/confirm-provider";
import { useT } from "../../components/i18n-provider";

export default function AdvisorDeleteButton({ advisorId, advisorName }: { advisorId: string; advisorName: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const t = useT();
  async function remove() {
    try {
      const response = await fetch(`/api/it-admin/advisors/${advisorId}`, { method: "DELETE" });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Could not delete advisor account."), "error"); return false; }
      showToast(t("Advisor account deleted."));
      router.push("/it-admin/advisors");
      router.refresh();
    } catch {
      showToast(t("Could not delete advisor account. Check your connection and try again."), "error");
      return false;
    }
  }
  return <button className="danger-button" type="button" onClick={() => void confirm({ title: t("Delete {name}?", { name: advisorName }), message: t("This removes the advisor account and they can no longer sign in. This cannot be undone."), confirmLabel: t("Delete advisor"), cancelLabel: t("Keep advisor"), busyLabel: t("Deleting…"), tone: "danger", icon: "trash", action: remove })}>{t("Delete advisor")}</button>;
}
