"use client";

import { useEffect, useState } from "react";

type NavigationItem = readonly [label: string, href: string, icon: string];

type PortalSidebarProps = {
  home: string;
  title: string;
  active: string;
  navigation: readonly NavigationItem[];
  counts: Record<string, number>;
};

function SidebarContent({ home, title, active, navigation, counts, onNavigate }: PortalSidebarProps & { onNavigate?: () => void }) {
  return <>
    <div className="portal-brand"><a className="portal-logo-link" href={home} aria-label="Studio in Italia home"><img className="portal-logo" src="/Studio-in-Italia-White.png" alt="Studio in Italia" /></a></div>
    <nav className="portal-nav" aria-label={`${title} navigation`}>
      {navigation.map(([label, href, icon]) => <a className={`portal-nav-link ${active === label ? "active" : ""}`} href={href} key={label} onClick={onNavigate}>{icon} <span>{label}</span>{counts[label] ? <em>{counts[label]}</em> : null}</a>)}
    </nav>
    <div className="portal-sidebar-footer">
      <footer className="portal-footer">© 2026 Studio Italia</footer>
    </div>
  </>;
}

export default function PortalSidebar({ home, title, active, navigation, counts }: PortalSidebarProps) {
  const [open, setOpen] = useState(false);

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
      <SidebarContent home={home} title={title} active={active} navigation={navigation} counts={counts} />
    </aside>
    <button className="mobile-menu-toggle" type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="mobile-portal-navigation" onClick={() => setOpen((current) => !current)}><span aria-hidden="true">{open ? "×" : "☰"}</span></button>
    <button className={`mobile-sidebar-backdrop ${open ? "is-visible" : ""}`} type="button" aria-label="Close navigation" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} />
    <aside id="mobile-portal-navigation" className={`portal-sidebar portal-sidebar-mobile ${open ? "is-open" : ""}`} aria-label={`${title} mobile navigation`} aria-hidden={!open}>
      <SidebarContent home={home} title={title} active={active} navigation={navigation} counts={counts} onNavigate={() => setOpen(false)} />
    </aside>
  </>;
}
