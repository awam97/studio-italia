"use client";

import { useRouter } from "next/navigation";
import { useToast } from "./components/toast-provider";
import { useConfirm } from "./components/confirm-provider";
import Icon from "./components/portal-icon";
import { useT } from "./components/i18n-provider";

export default function PortalLogout() {
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const t = useT();
  function logout() {
    void confirm({ title: t("Sign out?"), message: t("You will need your email and password to sign in again."), confirmLabel: t("Sign out"), busyLabel: t("Signing out…"), icon: "signout", action: signOut });
  }
  async function signOut() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) { showToast(t("Could not sign out. Please try again."), "error"); return false; }
      router.replace("/login");
      router.refresh();
    } catch {
      showToast(t("Could not sign out. Check your connection and try again."), "error");
      return false;
    }
  }
  return <button className="logout-button" type="button" onClick={logout}><Icon name="signout" size={16} />{t("Sign out")}</button>;
}
