"use client";

import { useT } from "./i18n-provider";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import Icon, { type IconName } from "./portal-icon";

/**
 * One confirmation pop-up for the whole portal (a bottom sheet on phones).
 *
 *   const confirm = useConfirm();
 *   const ok = await confirm({ title: "Delete passport.pdf?", message: "This cannot be undone.", confirmLabel: "Delete", tone: "danger", action: async () => { ... } });
 *
 * With `action`, the pop-up stays open and shows `busyLabel` while it runs, then closes.
 * With `note`, the person types a note first; it is passed to `action` and to the result.
 */
export type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  busyLabel?: string;
  tone?: "danger" | "primary";
  icon?: IconName;
  note?: { label: string; placeholder?: string; required?: boolean; maxLength?: number };
  /** Runs while the pop-up shows a busy state. Return false to keep the pop-up open (e.g. after an error toast). */
  action?: (note: string) => Promise<boolean | void> | boolean | void;
};

export type ConfirmResult = { confirmed: boolean; note: string };
type Pending = ConfirmOptions & { resolve: (result: ConfirmResult) => void };
type ConfirmFn = ((options: ConfirmOptions) => Promise<boolean>) & { withNote: (options: ConfirmOptions) => Promise<ConfirmResult> };

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error("useConfirm must be used inside ConfirmProvider");
  return context;
}

export default function ConfirmProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [pending, setPending] = useState<Pending | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [noteError, setNoteError] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const messageId = useId();
  const pendingRef = useRef<Pending | null>(null);
  pendingRef.current = pending;

  const open = useCallback((options: ConfirmOptions) => new Promise<ConfirmResult>((resolve) => {
    pendingRef.current?.resolve({ confirmed: false, note: "" });
    setNote("");
    setNoteError(false);
    setBusy(false);
    setPending({ ...options, resolve });
  }), []);

  const confirm = useMemo<ConfirmFn>(() => Object.assign((options: ConfirmOptions) => open(options).then((result) => result.confirmed), { withNote: open }), [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pending && !dialog.open) {
      dialog.showModal();
      // Focus the safe choice for danger actions; the note box when one is needed.
      requestAnimationFrame(() => (pending.note ? noteRef.current : pending.tone === "danger" ? dialog.querySelector<HTMLButtonElement>(".confirm-cancel") : confirmRef.current)?.focus());
    }
    if (!pending && dialog.open) dialog.close();
  }, [pending]);

  function finish(confirmed: boolean) {
    const current = pendingRef.current;
    if (!current) return;
    current.resolve({ confirmed, note: confirmed ? note.trim() : "" });
    setPending(null);
    setBusy(false);
  }

  function cancel() {
    if (busy) return;
    finish(false);
  }

  async function accept() {
    const current = pendingRef.current;
    if (!current || busy) return;
    const value = note.trim();
    if (current.note?.required && !value) { setNoteError(true); noteRef.current?.focus(); return; }
    if (current.action) {
      setBusy(true);
      let keepOpen = false;
      try { keepOpen = (await current.action(value)) === false; } catch { keepOpen = true; }
      if (keepOpen) { setBusy(false); return; }
    }
    finish(true);
  }

  const tone = pending?.tone ?? "primary";
  const icon = pending?.icon ?? (tone === "danger" ? "alert" : "check");

  return <ConfirmContext.Provider value={confirm}>
    {children}
    <dialog ref={dialogRef} className="portal-dialog compact-dialog confirm-dialog" role="alertdialog" aria-labelledby={titleId} aria-describedby={pending?.message ? messageId : undefined}
      onCancel={(event) => { event.preventDefault(); cancel(); }}
      onClick={(event) => { if (event.target === event.currentTarget) cancel(); }}>
      {pending ? <form className="portal-dialog-body confirm-body" method="dialog" onSubmit={(event) => { event.preventDefault(); void accept(); }}>
        <span className={`confirm-icon is-${tone}`} aria-hidden="true"><Icon name={icon} size={22} /></span>
        <div className="confirm-text">
          <h2 id={titleId}>{pending.title}</h2>
          {pending.message ? <div id={messageId} className="confirm-message">{pending.message}</div> : null}
        </div>
        {pending.note ? <label className="confirm-note">
          <span>{pending.note.label}</span>
          <textarea ref={noteRef} rows={3} value={note} maxLength={pending.note.maxLength ?? 1000} placeholder={pending.note.placeholder} disabled={busy} aria-invalid={noteError || undefined}
            onChange={(event) => { setNote(event.target.value); if (noteError) setNoteError(false); }} />
          {noteError ? <small className="confirm-note-error" role="alert">Add a note before you continue.</small> : null}
        </label> : null}
        <div className="confirm-actions">
          <button className="secondary-button confirm-cancel" type="button" disabled={busy} onClick={cancel}>{pending.cancelLabel ?? t("Cancel")}</button>
          <button ref={confirmRef} className={tone === "danger" ? "danger-button" : "primary-button"} type="submit" disabled={busy}>{busy ? pending.busyLabel ?? t("Working…") : pending.confirmLabel ?? t("Confirm")}</button>
        </div>
      </form> : null}
    </dialog>
  </ConfirmContext.Provider>;
}
