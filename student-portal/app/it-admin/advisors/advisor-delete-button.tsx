"use client";
import { useRouter } from "next/navigation";
import { useToast } from "../../components/toast-provider";
export default function AdvisorDeleteButton({ advisorId }: { advisorId: string }) { const router = useRouter(); const { showToast } = useToast(); async function remove() { if (!window.confirm("Delete this advisor account? This cannot be undone.")) return; const response = await fetch(`/api/it-admin/advisors/${advisorId}`, { method: "DELETE" }); const body = await response.json(); if (!response.ok) { showToast(body.error ?? "Could not delete advisor account.", "error"); return; } showToast("Advisor account deleted."); router.refresh(); } return <button className="text-button danger-text" type="button" onClick={remove}>Delete</button>; }
