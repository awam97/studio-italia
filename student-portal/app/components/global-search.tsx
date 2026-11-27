"use client";

import { useEffect, useId, useRef, useState } from "react";
import Icon, { type IconName } from "./portal-icon";
import { useT } from "./i18n-provider";

type SearchResult = { kind: "student" | "advisor" | "university" | "programme"; title: string; detail: string; href: string };
const kindIcon: Record<SearchResult["kind"], IconName> = { student: "profile", advisor: "students", university: "destinations", programme: "graduation" };
const kindLabel = { student: "Student", advisor: "Advisor", university: "University", programme: "Programme" } as const;

export default function GlobalSearch({ placeholder }: { placeholder: string }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setMobileOpen(true);
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    const onPointer = (event: PointerEvent) => { if (rootRef.current && event.target instanceof Node && !rootRef.current.contains(event.target)) { setOpen(false); setMobileOpen(false); } };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) { setResults([]); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) return;
        const body = await response.json() as { results: SearchResult[] };
        setResults(body.results);
        setHighlight(0);
      } catch { /* aborted or offline */ } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 180);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query]);

  const showPanel = open && query.trim().length >= 2;

  return <div className={`portal-search ${mobileOpen ? "is-mobile-open" : ""}`} ref={rootRef}>
    <button className="portal-search-toggle icon-button" type="button" aria-label={t("Search")} onClick={() => { setMobileOpen(true); window.setTimeout(() => inputRef.current?.focus(), 0); }}><Icon name="search" size={20} /></button>
    <div className="portal-search-field">
      <Icon name="search" size={16} />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={placeholder}
        aria-activedescendant={showPanel && results[highlight] ? `${listId}-${highlight}` : undefined}
        placeholder={placeholder}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); setHighlight((value) => Math.min(value + 1, results.length - 1)); }
          else if (event.key === "ArrowUp") { event.preventDefault(); setHighlight((value) => Math.max(value - 1, 0)); }
          else if (event.key === "Enter" && results[highlight]) { event.preventDefault(); window.location.assign(results[highlight].href); }
          else if (event.key === "Escape") { setOpen(false); setMobileOpen(false); inputRef.current?.blur(); }
        }}
      />
      <kbd className="portal-search-kbd" aria-hidden="true">Ctrl K</kbd>
      <button className="portal-search-close icon-button" type="button" aria-label={t("Close search")} onClick={() => { setMobileOpen(false); setOpen(false); }}><Icon name="close" size={18} /></button>
    </div>
    {showPanel ? <div className="portal-search-panel" id={listId} role="listbox" aria-label={t("Search results")}>
      {results.length ? results.map((result, index) => <a id={`${listId}-${index}`} role="option" aria-selected={index === highlight} className={index === highlight ? "is-active" : ""} href={result.href} key={`${result.kind}-${result.href}`} onMouseEnter={() => setHighlight(index)}>
        <span className="portal-search-icon"><Icon name={kindIcon[result.kind]} size={16} /></span>
        <span className="portal-search-text"><strong>{result.title}</strong><small>{result.detail}</small></span>
        <span className="chip chip-grey">{t(kindLabel[result.kind])}</span>
      </a>) : <p className="portal-search-empty">{loading ? t("Searching…") : t("No matches. Try a city, region or programme name.")}</p>}
    </div> : null}
  </div>;
}
