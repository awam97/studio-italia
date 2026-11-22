"use client";

import { useEffect, useState } from "react";
import ChevronDownIcon from "./chevron-down-icon";

type NavigationItem = readonly [label: string, href: string, icon: string];
type SidebarApplication = { id: string; title: string; status: string; progress: number };

type PortalSidebarProps = {
  home: string;
  title: string;
  active: string;
  navigation: readonly NavigationItem[];
  counts: Record<string, number>;
  applications?: readonly SidebarApplication[];
  applicationId?: string;
};

function SidebarContent({ home, title, active, navigation, counts, applications = [], applicationId, onNavigate }: PortalSidebarProps & { onNavigate?: () => void }) {
  const selectedApplication = applications.find((application) => application.id === applicationId) ?? applications[0];
  const currentPath = navigation.find(([label]) => label === active)?.[1].split("?")[0] ?? home;

  return <>
    <div className="portal-brand"><a className="portal-logo-link" href={home} aria-label="Studio in Italia home"><img className="portal-logo" src="/Studio-in-Italia-White.png" alt="Studio in Italia" /></a></div>
    <nav className="portal-nav" aria-label={`${title} navigation`}>
      {navigation.map(([label, href, icon]) => <a className={`portal-nav-link ${active === label ? "active" : ""}`} href={href} key={label} onClick={onNavigate}>{icon} <span>{label}</span>{counts[label] ? <em>{counts[label]}</em> : null}</a>)}
    </nav>
    <div className="portal-sidebar-footer">
    {applications.length ? <details className="portal-sidebar-application-menu" data-dismiss-outside>
      <summary className="portal-sidebar-application-summary" aria-label="Choose application">
        <span className="portal-sidebar-application-icon" aria-hidden="true">◌</span>
        <span className="portal-sidebar-application-current"><small>Applications</small><strong>{selectedApplication?.title ?? "Choose application"}</strong></span>
        <ChevronDownIcon className="portal-sidebar-application-chevron" />
      </summary>
      <div className="portal-sidebar-application-panel" role="menu">
        {applications.map((application) => <a className={application.id === selectedApplication?.id ? "selected" : ""} href={`${currentPath}?applicationId=${encodeURIComponent(application.id)}`} role="menuitem" key={application.id} onClick={onNavigate}>
          <strong>{application.title}</strong>
          <small>{application.progress}% complete · {application.status.toLowerCase()}</small>
        </a>)}
        {home === "/student" ? <a className="portal-sidebar-application-new" href="/student/applications/new" role="menuitem" onClick={onNavigate}><strong>+ New application</strong></a> : null}
      </div>
    </details> : home === "/student" ? <a className="portal-sidebar-application-create portal-sidebar-application-start" href="/student/applications/new" onClick={onNavigate}>Start an application</a> : null}
      <footer className="portal-footer">© 2026 Studio Italia</footer>
    </div>
  </>;
}

export default function PortalSidebar({ home, title, active, navigation, counts, applications, applicationId }: PortalSidebarProps) {
  const [open, setOpen] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(counts.Messages ?? 0);

  useEffect(() => {
    let activeRequest = true;
    const refreshUnreadMessages = async () => {
      try {
        const response = await fetch("/api/messages/unread-count", { cache: "no-store" });
        if (!response.ok || !activeRequest) return;
        const result = await response.json() as { count?: number };
        if (typeof result.count === "number") setUnreadMessages(result.count);
      } catch { /* Keep the server-rendered count when polling is unavailable. */ }
    };
    void refreshUnreadMessages();
    const interval = window.setInterval(refreshUnreadMessages, 3000);
    return () => { activeRequest = false; window.clearInterval(interval); };
  }, []);

  const liveCounts = { ...counts, Messages: unreadMessages };

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return <>
    <aside className="portal-sidebar portal-sidebar-desktop">
      <SidebarContent home={home} title={title} active={active} navigation={navigation} counts={liveCounts} applications={applications} applicationId={applicationId} />
    </aside>
    <button className="mobile-menu-toggle" type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="mobile-portal-navigation" onClick={() => setOpen((current) => !current)}><span aria-hidden="true">{open ? "×" : "☰"}</span></button>
    <button className={`mobile-sidebar-backdrop ${open ? "is-visible" : ""}`} type="button" aria-label="Close navigation" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} />
    <aside id="mobile-portal-navigation" className={`portal-sidebar portal-sidebar-mobile ${open ? "is-open" : ""}`} aria-label={`${title} mobile navigation`} aria-hidden={!open}>
      <SidebarContent home={home} title={title} active={active} navigation={navigation} counts={liveCounts} applications={applications} applicationId={applicationId} onNavigate={() => setOpen(false)} />
    </aside>
  </>;
}
