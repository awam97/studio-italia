"use client";

import { useState } from "react";
import { useToast } from "../components/toast-provider";

type PhaseStatus = "LOCKED" | "CURRENT" | "COMPLETED";

export default function PhaseActions({ phaseId, status }: { phaseId: string; status: PhaseStatus }) {
  const { showToast } = useToast();
  const [value, setValue] = useState(status);
  const [saving, setSaving] = useState(false);
  async function update(next: PhaseStatus) {
    setValue(next);
    setSaving(true);
    try {
      const response = await fetch(`/api/advisor/phases/${phaseId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }) });
      if (!response.ok) { setValue(status); showToast("Could not update the phase.", "error"); }
      else showToast(`Phase marked ${next.toLowerCase()}.`);
    } catch {
      setValue(status);
      showToast("Could not update the phase. Check your connection and try again.", "error");
    }
    setSaving(false);
  }
  return <select className="phase-select" value={value} disabled={saving} onChange={(event) => update(event.target.value as PhaseStatus)} aria-label="Update phase status"><option value="LOCKED">Locked</option><option value="CURRENT">Current</option><option value="COMPLETED">Completed</option></select>;
}
