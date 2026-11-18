"use client";

import { useRouter } from "next/navigation";

export default function PortalLogout() {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }
  return <button className="logout-button" onClick={logout}><span aria-hidden="true">↪</span>Sign out</button>;
}
