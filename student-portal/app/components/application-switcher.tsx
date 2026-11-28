"use client";

import { usePathname } from "next/navigation";
import Icon from "./portal-icon";
import { useT } from "./i18n-provider";
import { translateApplicationTitle } from "../../lib/i18n/notification-text";

type SwitcherApplication = { id: string; title: string; status: string; progress: number };

/** Student application picker in the top bar (moved from the bottom of the sidebar). */
export default function ApplicationSwitcher({ applications, applicationId }: { applications: SwitcherApplication[]; applicationId?: string }) {
  const t = useT();
  const pathname = usePathname() || "/student";
  const selected = applications.find((application) => application.id === applicationId) ?? applications[0];
  const basePath = pathname.startsWith("/student/applications/") || pathname.startsWith("/student/destinations/") ? "/student" : pathname;
  if (!applications.length) return <a className="portal-app-switcher-start" href="/student/applications/new"><Icon name="plus" size={16} />{t("Start an application")}</a>;
  return <details className="portal-app-switcher portal-sidebar-application-menu" data-dismiss-outside>
    <summary aria-label={t("Choose application")}>
      <span className="portal-app-switcher-current"><small>{t("Application")}</small><strong>{selected ? translateApplicationTitle(t, selected.title) : t("Choose application")}</strong></span>
      <Icon name="chevronDown" size={16} className="portal-app-switcher-chevron" />
    </summary>
    <div className="portal-app-switcher-panel" role="menu">
      {applications.map((application) => <a className={application.id === selected?.id ? "selected" : ""} href={`${basePath}?applicationId=${encodeURIComponent(application.id)}`} role="menuitem" key={application.id}>
        <strong>{translateApplicationTitle(t, application.title)}</strong>
        <small>{t("{percent} complete", { percent: t.number(application.progress / 100, { style: "percent" }) })} · {t.dynamic(application.status.toLowerCase())}</small>
        {application.id === selected?.id ? <Icon name="check" size={16} /> : null}
      </a>)}
      <a className="portal-app-switcher-new" href="/student/applications/new" role="menuitem"><Icon name="plus" size={16} /><strong>{t("New application")}</strong></a>
    </div>
  </details>;
}
