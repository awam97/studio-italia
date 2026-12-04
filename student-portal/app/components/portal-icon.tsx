// Line icons shared across the portal (24×24, stroke = currentColor).
const paths = {
  overview: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
  applications: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  journey: "M4 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0M16 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7",
  documents: "M14 3H6v18h12V7zM14 3v4h4",
  payments: "M18 6.5A7 7 0 1 0 18 17.5M4 10h9M4 14h9",
  appointments: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4",
  messages: "M4 5h16v11H9l-5 4z",
  destinations: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  students: "M5 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.5",
  phases: "m12 3 9 5-9 5-9-5zM3 13l9 5 9-5",
  activity: "M3 12h4l3-7 4 14 3-7h4",
  settings: "M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1",
  support: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  profile: "M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21c0-4 4-6 8-6s8 2 8 6",
  signout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  search: "M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0M20 20l-4-4",
  plus: "M12 5v14M5 12h14",
  check: "m5 12 5 5 9-10",
  send: "M4 12 20 4l-6 16-3-7z",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  lock: "M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  filter: "M4 5h16l-6 8v6l-4-2v-4z",
  help: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  chevronDown: "m6 9 6 6 6-6",
  chevronLeft: "m15 6-6 6 6 6",
  chevronRight: "m9 6 6 6-6 6",
  close: "M6 6l12 12M18 6 6 18",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  drag: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  copy: "M9 9h11v11H9zM5 15V4h11",
  archive: "M3 4h18v4H3zM5 8v12h14V8M10 12h4",
  restore: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  graduation: "M2 10l10-6 10 6-10 6zM6 12v5c3 2 9 2 12 0v-5",
  pin: "M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM10 9a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  globe: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  video: "M3 7h12v10H3zM15 10.5 21 7v10l-6-3.5",
  alert: "M12 3 2 20h20zM12 10v4M12 17h.01",
} as const;

export type IconName = keyof typeof paths;

// Icons that point along the reading direction; app/rtl.css mirrors them on Arabic pages.
const directional = new Set<IconName>(["chevronLeft", "chevronRight", "send", "signout"]);

export default function Icon({ name, size = 18, className, strokeWidth = 1.8 }: { name: IconName; size?: number; className?: string; strokeWidth?: number }) {
  const dotted = name === "more" || name === "drag";
  const classes = directional.has(name) ? [className, "icon-directional"].filter(Boolean).join(" ") : className;
  return <svg className={classes} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={dotted ? 3 : strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>;
}
