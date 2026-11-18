import type { ReactNode } from "react";
import PortalLogout from "../portal-logout";

type PortalRole = "student" | "advisor";

const studentNavigation = [
  ["Overview", "/student", "⌂"],
  ["My journey", "/student/journey", "◌"],
  ["Documents", "/student/documents", "▣"],
  ["Appointments", "/student/appointments", "◷"],
  ["Payments", "/student/payments", "€"],
  ["Messages", "/student/messages", "♧"],
] as const;

const advisorNavigation = [
  ["Overview", "/advisor", "⌂"],
  ["Students", "/advisor/students", "♙"],
  ["Documents", "/advisor/documents", "▣"],
  ["Appointments", "/advisor/appointments", "◷"],
  ["Messages", "/advisor/messages", "✉"],
  ["Activity", "/advisor/activity", "◌"],
] as const;

export default function PortalLayout({ role, name, initials, active, children, counts = {} }: { role: PortalRole; name: string; initials: string; active: string; children: ReactNode; counts?: Record<string, number> }) {
  const navigation = role === "student" ? studentNavigation : advisorNavigation;
  const title = role === "student" ? "student portal" : "advisor workspace";
  const home = role === "student" ? "/student" : "/advisor";
  return <main className={`portal-shell ${role === "advisor" ? "advisor-shell" : ""}`}><aside className="portal-sidebar"><div className="portal-brand"><div className="portal-mark">S</div><div><strong>studio italia</strong><small>{title}</small></div></div><nav className="portal-nav" aria-label={`${title} navigation`}>{navigation.map(([label, href, icon]) => <a className={active === label ? "active" : ""} href={href} key={label}>{icon} <span>{label}</span>{counts[label] ? <em>{counts[label]}</em> : null}</a>)}</nav><div className="portal-sidebar-footer"><div className="portal-nav-logout"><PortalLogout /></div><p className="portal-help">Need help?<br /><a href="mailto:support@studio-italia.local">Contact support →</a></p><footer className="portal-footer">© 2026 Studio Italia</footer></div></aside><section className="portal-main"><header className="portal-topbar"><span className="portal-crumb">{title} <b>/</b> <strong>{active}</strong></span><div className="portal-user"><a className="notification" href="/notifications" aria-label="View notifications"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 10h18c0-3-3-3-3-10" /><path d="M10 21h4" /></svg><i /></a><span className="avatar">{initials}</span><strong>{name}</strong></div></header>{children}</section></main>;
}
