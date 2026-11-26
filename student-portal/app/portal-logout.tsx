"use client";

import { useRouter } from "next/navigation";
import { useToast } from "./components/toast-provider";
import Icon from "./components/portal-icon";

export default function PortalLogout() {
  const router = useRouter();
  const { showToast } = useToast();
  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) { showToast("Could not sign out. Please try again.", "error"); return; }
      router.replace("/login");
      router.refresh();
    } catch {
      showToast("Could not sign out. Check your connection and try again.", "error");
    }
  }
  return <button className="logout-button" onClick={logout}><Icon name="signout" size={16} />Sign out</button>;
}
