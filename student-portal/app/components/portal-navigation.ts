import type { IconName } from "./portal-icon";

export type PortalRole = "student" | "advisor" | "it_admin";
export type NavItem = { label: string; href: string; icon: IconName; aliases?: string[] };
export type NavGroup = { title: string; items: NavItem[] };

export const portalNavigation: Record<PortalRole, NavGroup[]> = {
  student: [
    { title: "My application", items: [
      { label: "Overview", href: "/student", icon: "overview" },
      { label: "Applications", href: "/student/applications", icon: "applications" },
      { label: "My journey", href: "/student/journey", icon: "journey" },
      { label: "Documents", href: "/student/documents", icon: "documents" },
      { label: "Payments", href: "/student/payments", icon: "payments" },
      { label: "Appointments", href: "/student/appointments", icon: "appointments" },
      { label: "Messages", href: "/student/messages", icon: "messages" },
    ] },
    { title: "Explore", items: [{ label: "Study destinations", href: "/student/destinations", icon: "destinations" }] },
  ],
  advisor: [
    { title: "Work", items: [
      { label: "Overview", href: "/advisor", icon: "overview" },
      { label: "Students", href: "/advisor/students", icon: "students" },
      { label: "Documents", href: "/advisor/documents", icon: "documents" },
      { label: "Messages", href: "/advisor/messages", icon: "messages" },
      { label: "Appointments", href: "/advisor/appointments", icon: "appointments" },
    ] },
    { title: "Guide", items: [{ label: "Study destinations", href: "/advisor/destinations", icon: "destinations" }] },
    { title: "Manage", items: [
      { label: "Phases and pricing", href: "/advisor/phases", icon: "phases", aliases: ["Phases"] },
      { label: "Payments", href: "/advisor/payments", icon: "payments" },
      { label: "Activity", href: "/advisor/activity", icon: "activity" },
    ] },
  ],
  it_admin: [
    { title: "IT administration", items: [
      { label: "Overview", href: "/it-admin", icon: "overview" },
      { label: "Advisors", href: "/it-admin/advisors", icon: "students" },
      { label: "Messages", href: "/it-admin/messages", icon: "messages" },
      { label: "Support requests", href: "/it-admin/support", icon: "support" },
      { label: "Settings", href: "/it-admin/settings", icon: "settings" },
    ] },
  ],
};

/** The four sections each role uses most; everything else sits behind "More" on phones. */
export const mobileTabs: Record<PortalRole, { label: string; target: string }[]> = {
  student: [{ label: "Home", target: "Overview" }, { label: "Journey", target: "My journey" }, { label: "Documents", target: "Documents" }, { label: "Messages", target: "Messages" }],
  advisor: [{ label: "Home", target: "Overview" }, { label: "Students", target: "Students" }, { label: "Documents", target: "Documents" }, { label: "Messages", target: "Messages" }],
  it_admin: [{ label: "Home", target: "Overview" }, { label: "Advisors", target: "Advisors" }, { label: "Messages", target: "Messages" }, { label: "Settings", target: "Settings" }],
};

export function matchesNav(item: NavItem, active: string) {
  return item.label === active || Boolean(item.aliases?.includes(active));
}
