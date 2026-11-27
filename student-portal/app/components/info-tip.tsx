"use client";

import type { ReactNode } from "react";
import { useT } from "./i18n-provider";
import Icon from "./portal-icon";

/** A small (i) button that shows helper text in a popover, so explanations don't sit on the page. */
export default function InfoTip({ children, label, align = "left" }: { children: ReactNode; label?: string; align?: "left" | "right" }) {
  const t = useT();
  label ??= t("More information");
  return <details className={`info-tip info-tip-${align}`} data-dismiss-outside>
    <summary aria-label={label} title={label}><Icon name="help" size={16} /></summary>
    <div className="info-tip-panel" role="note">{children}</div>
  </details>;
}
