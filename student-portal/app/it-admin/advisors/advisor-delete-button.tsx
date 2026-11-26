"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../../components/toast-provider";

export default function AdvisorDeleteButton({ advisorId, advisorName }: { advisorId: string; advisorName: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [state, setState] = useState<"idle" | "confirm" | "busy">("idle");
  async function remove() {
    setState("busy");
    try {
      const response = await fetch(`/api/it-admin/advisors/${advisorId}`, { method: "DELETE" });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { showToast(body.error ?? "Could not delete advisor account.", "error"); setState("idle"); return; }
      showToast("Advisor account deleted.");
      router.push("/it-admin/advisors");
      router.refresh();
    } catch {
      showToast("Could not delete advisor account. Check your connection and try again.", "error");
      setState("idle");
    }
  }
  if (state === "idle") return <button className="danger-button" type="button" onClick={() => setState("confirm")}>Delete advisor</button>;
  return <div className="danger-confirm"><p>Delete {advisorName}? This cannot be undone.</p><div><button className="secondary-button" type="button" disabled={state === "busy"} onClick={() => setState("idle")}>Keep advisor</button><button className="danger-button" type="button" disabled={state === "busy"} onClick={remove}>{state === "busy" ? "Deleting…" : "Yes, delete"}</button></div></div>;
}
