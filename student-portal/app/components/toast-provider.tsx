"use client";

import { useT } from "./i18n-provider";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; kind: ToastKind; message: string };
type ToastContextValue = { showToast: (message: string, kind?: ToastKind) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const removeToast = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message: string, kind: ToastKind = "success") => {
    const id = nextId.current++;
    setToasts((items) => [...items.slice(-3), { id, kind, message }]);
    timers.current.set(id, setTimeout(() => removeToast(id), 4500));
  }, [removeToast]);

  useEffect(() => () => {
    timers.current.forEach((timer) => clearTimeout(timer));
    timers.current.clear();
  }, []);

  return <ToastContext.Provider value={{ showToast }}><>{children}</><div className="portal-toast-region" aria-live="polite" aria-atomic="false">{toasts.map((toast) => <div className={`portal-toast portal-toast-${toast.kind}`} key={toast.id} role={toast.kind === "error" ? "alert" : "status"}><span className="portal-toast-icon" aria-hidden="true">{toast.kind === "success" ? "✓" : toast.kind === "error" ? "!" : "i"}</span><span>{toast.message}</span><button type="button" aria-label={t("Dismiss notification")} onClick={() => removeToast(toast.id)}>×</button></div>)}</div></ToastContext.Provider>;
}
