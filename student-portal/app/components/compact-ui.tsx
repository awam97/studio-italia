"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Icon, { type IconName } from "./portal-icon";
import { useT } from "./i18n-provider";

/**
 * Space-saving building blocks for the decluttered portal (Nov 2026):
 * secondary content lives behind a button (ModalButton) or a tab (Tabs)
 * instead of sitting on the page all the time.
 */

/** A controlled dialog (a bottom sheet on phones). */
export function Modal({ open, onClose, title, children, side = false, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; side?: boolean; wide?: boolean }) {
  const t = useT();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return <dialog ref={dialogRef} className={`${side ? "portal-side-dialog" : "portal-dialog"} compact-dialog${wide ? " compact-dialog-wide" : ""}`} aria-labelledby={titleId} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="portal-dialog-body">
      <div className="portal-dialog-header"><h2 id={titleId}>{title}</h2><button className="icon-button" type="button" aria-label={t("Close")} onClick={onClose}><Icon name="close" /></button></div>
      {open ? children : null}
    </div>
  </dialog>;
}

/** A button that opens its children in a dialog (a bottom sheet on phones). */
export function ModalButton({ label, title, icon, className = "secondary-button", children, side = false, wide = false, ariaLabel, openOnLoad = false }: { label: ReactNode; title: string; icon?: IconName; className?: string; children: ReactNode; side?: boolean; wide?: boolean; ariaLabel?: string; openOnLoad?: boolean }) {
  const [open, setOpen] = useState(openOnLoad);
  const wrapperRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // Content inside the modal can close it with closeContainingModal(element).
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const close = () => setOpen(false);
    wrapper.addEventListener("portal-modal-close", close);
    return () => wrapper.removeEventListener("portal-modal-close", close);
  }, []);

  return <span className="modal-button-wrapper" ref={wrapperRef}>
    <button className={className} type="button" aria-label={ariaLabel} aria-haspopup="dialog" onClick={() => setOpen(true)}>{icon ? <Icon name={icon} size={16} /> : null}{label}</button>
    <Modal open={open} onClose={() => setOpen(false)} title={title} side={side} wide={wide}>{children}</Modal>
  </span>;
}

/** Closes the ModalButton dialog that contains `element`, if any. */
export function closeContainingModal(element: Element | null) {
  element?.dispatchEvent(new Event("portal-modal-close", { bubbles: true }));
}

export type TabItem = { id: string; label: string; count?: number; content: ReactNode };

/** Underlined tabs; only the selected panel is shown. */
export function Tabs({ tabs, label, className = "", initial }: { tabs: TabItem[]; label: string; className?: string; initial?: string }) {
  const [selected, setSelected] = useState(initial && tabs.some((tab) => tab.id === initial) ? initial : tabs[0]?.id);
  const baseId = useId();
  return <div className={`compact-tabs ${className}`}>
    <div className="portal-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => <button key={tab.id} id={`${baseId}-${tab.id}-tab`} type="button" role="tab" aria-selected={selected === tab.id} aria-controls={`${baseId}-${tab.id}`} onClick={() => setSelected(tab.id)}>
        {tab.label}{typeof tab.count === "number" ? <span className="count">{tab.count}</span> : null}
      </button>)}
    </div>
    {tabs.map((tab) => <div key={tab.id} id={`${baseId}-${tab.id}`} role="tabpanel" aria-labelledby={`${baseId}-${tab.id}-tab`} hidden={selected !== tab.id}>{tab.content}</div>)}
  </div>;
}
