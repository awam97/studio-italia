"use client";

import { useEffect, useState } from "react";
import Icon from "./portal-icon";
import PortalLogout from "../portal-logout";
import { matchesNav, type NavGroup } from "./portal-navigation";
import LanguageSwitch from "./language-switch";
import { useT } from "./i18n-provider";

type PortalSidebarProps = {
  home: string;
  title: string;
  active: string;
  groups: NavGroup[];
  tabs: { label: string; target: string }[];
  counts: Record<string, number>;
  notificationCount: number;
};

function useUnreadMessages(initial: number) {
  const [unreadMessages, setUnreadMessages] = useState(initial);
  useEffect(() => {
    let activeRequest = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/messages/unread-count", { cache: "no-store" });
        if (!response.ok || !activeRequest) return;
        const result = await response.json() as { count?: number };
        if (typeof result.count === "number") setUnreadMessages(result.count);
      } catch { /* Keep the server-rendered count when polling is unavailable. */ }
    };
    void refresh();
    const interval = window.setInterval(refresh, 3000);
    return () => { activeRequest = false; window.clearInterval(interval); };
  }, []);
  return unreadMessages;
}

export default function PortalSidebar({ home, title, active, groups, tabs, counts, notificationCount }: PortalSidebarProps) {
  const t = useT();
  const unreadMessages = useUnreadMessages(counts.Messages ?? 0);
  const [moreOpen, setMoreOpen] = useState(false);
  const liveCounts: Record<string, number> = { ...counts, Messages: unreadMessages };
  const items = groups.flatMap((group) => group.items);
  const tabItems = tabs.map((tab) => ({ ...tab, item: items.find((item) => item.label === tab.target) })).filter((tab) => tab.item);
  const moreItems = items.filter((item) => !tabs.some((tab) => tab.target === item.label));
  const activeInTabs = tabItems.some((tab) => tab.item && matchesNav(tab.item, active));

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMoreOpen(false); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [moreOpen]);

  return <>
    <aside className="portal-sidebar">
      <a className="portal-brand" href={home} aria-label={t("Studio in Italia home")}><img className="portal-logo" src="/madavia-logo-on-navy.svg" alt="Madavia" width={387} height={96} /></a>
      <nav className="portal-nav" aria-label={t("{section} navigation", { section: title })}>
        {groups.map((group) => <div className="portal-nav-group" key={group.title}>
          <span className="portal-nav-group-title">{t.dynamic(group.title)}</span>
          {group.items.map((item) => {
            const current = matchesNav(item, active);
            return <a className={`portal-nav-link ${current ? "active" : ""}`} href={item.href} key={item.label} aria-current={current ? "page" : undefined}>
              <Icon name={item.icon} /><span>{t.dynamic(item.label)}</span>{liveCounts[item.label] ? <em aria-label={t("{count} new", { count: liveCounts[item.label] })}>{liveCounts[item.label]}</em> : null}
            </a>;
          })}
        </div>)}
      </nav>
      <footer className="portal-footer"><LanguageSwitch className="portal-footer-language" /><span>© 2026 Studio Italia</span></footer>
    </aside>

    <nav className="portal-tabbar" aria-label={t("{section} sections", { section: title })}>
      {tabItems.map(({ label, item }) => {
        const current = Boolean(item && matchesNav(item, active));
        return <a className={`portal-tab ${current ? "active" : ""}`} href={item!.href} key={label} aria-current={current ? "page" : undefined}>
          <span className="portal-tab-icon"><Icon name={item!.icon} size={22} />{liveCounts[item!.label] ? <i aria-hidden="true" /> : null}</span>{t.dynamic(label)}
        </a>;
      })}
      <button className={`portal-tab ${!activeInTabs ? "active" : ""}`} type="button" aria-expanded={moreOpen} aria-controls="portal-more-sheet" onClick={() => setMoreOpen(true)}>
        <span className="portal-tab-icon"><Icon name="more" size={22} />{moreItems.some((item) => liveCounts[item.label]) || notificationCount ? <i aria-hidden="true" /> : null}</span>{t("More")}
      </button>
    </nav>

    <div className={`portal-sheet-backdrop ${moreOpen ? "is-open" : ""}`} onClick={() => setMoreOpen(false)} aria-hidden="true" />
    <div id="portal-more-sheet" className={`portal-sheet ${moreOpen ? "is-open" : ""}`} role="dialog" aria-modal="true" aria-label={t("More")} aria-hidden={!moreOpen} inert={!moreOpen}>
      <div className="portal-sheet-handle" aria-hidden="true" />
      <div className="portal-sheet-heading"><strong>{t("More")}</strong><button type="button" className="icon-button" aria-label={t("Close")} onClick={() => setMoreOpen(false)}><Icon name="close" /></button></div>
      <nav className="portal-sheet-list" aria-label={t("More sections")}>
        {moreItems.map((item) => <a className={matchesNav(item, active) ? "active" : ""} href={item.href} key={item.label}><Icon name={item.icon} size={20} /><span>{t.dynamic(item.label)}</span>{liveCounts[item.label] ? <em>{liveCounts[item.label]}</em> : null}</a>)}
        <a className={active === "Profile" ? "active" : ""} href="/profile"><Icon name="profile" size={20} /><span>{t("Profile")}</span></a>
        <a className={active === "Notifications" ? "active" : ""} href="/notifications"><Icon name="bell" size={20} /><span>{t("Notifications")}</span>{notificationCount ? <em>{notificationCount}</em> : null}</a>
        <LanguageSwitch className="portal-sheet-language" />
        <div className="portal-sheet-signout"><PortalLogout /></div>
      </nav>
    </div>
  </>;
}
