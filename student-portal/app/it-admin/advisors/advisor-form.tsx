"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../../components/toast-provider";

export default function AdvisorForm() {
  const dialogRef = useRef<HTMLDialogElement>(null); const router = useRouter(); const { showToast } = useToast(); const [form, setForm] = useState({ name: "", email: "", password: "" }); const [busy, setBusy] = useState(false);
  function open() { dialogRef.current?.showModal(); }
  function close() { if (!busy) dialogRef.current?.close(); }
  async function submit(event: React.FormEvent) { event.preventDefault(); setBusy(true); try { const response = await fetch("/api/it-admin/advisors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) }); const body = await response.json(); if (!response.ok) { showToast(body.error ?? "Could not create advisor account.", "error"); return; } showToast("Advisor account created."); setForm({ name: "", email: "", password: "" }); dialogRef.current?.close(); router.refresh(); } catch { showToast("Could not create advisor account. Check your connection and try again.", "error"); } finally { setBusy(false); } }
  return <><button className="primary-button" type="button" onClick={open}>Add new advisor</button><dialog ref={dialogRef} className="portal-modal"><div className="portal-modal-body"><div className="portal-modal-header"><div><span className="phase-eyebrow">NEW ADVISOR</span><h2>Create advisor account</h2></div><button className="portal-modal-close" type="button" onClick={close} aria-label="Close">×</button></div><form className="portal-modal-form" onSubmit={submit}><label><span>Name</span><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label><label><span>Email</span><input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label><span>Password</span><input required minLength={12} type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label><div className="portal-modal-actions"><button className="secondary-button" type="button" onClick={close} disabled={busy}>Cancel</button><button className="primary-button" type="submit" disabled={busy}>{busy ? "Creating…" : "Create advisor"}</button></div></form></div></dialog></>;
}
