"use client";

import { useRouter } from "next/navigation";
import { useToast } from "../../components/toast-provider";
import { useConfirm } from "../../components/confirm-provider";

export default function AdvisorDeleteButton({ advisorId, advisorName }: { advisorId: string; advisorName: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  async function remove() {
    try {
      const response = await fetch(`/api/it-admin/advisors/${advisorId}`, { method: "DELETE" });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ?? "Could not delete advisor account.", "error"); return false; }
      showToast("Advisor account deleted.");
      router.push("/it-admin/advisors");
      router.refresh();
    } catch {
      showToast("Could not delete advisor account. Check your connection and try again.", "error");
      return false;
    }
  }
  return <button className="danger-button" type="button" onClick={() => void confirm({ title: `Delete ${advisorName}?`, message: "This removes the advisor account and they can no longer sign in. This cannot be undone.", confirmLabel: "Delete advisor", cancelLabel: "Keep advisor", busyLabel: "Deleting…", tone: "danger", icon: "trash", action: remove })}>Delete advisor</button>;
}
