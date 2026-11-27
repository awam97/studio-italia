import type { ReactNode } from "react";

// Small server-rendered charts for the overview dashboards. No client JS:
// each mark carries a native <title> tooltip, and every chart has a text label.

export function StatTrend({ tone = "neutral", up = false, children }: { tone?: "up" | "neutral" | "warn"; up?: boolean; children: ReactNode }) {
  return <span className={`stat-trend trend-${tone}`}>
    {up ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg> : null}
    {children}
  </span>;
}

// `reverse` draws the newest month first from the left edge, for right-to-left pages where time runs leftwards.
type MonthBarsProps = { months: Array<{ key: string; label: string; name: string; value: number }>; format: (value: number) => string; label: string; reverse?: boolean };

// Two drawings of the same chart, so the text stays readable: a wide one for desktop and a narrow one for phones.
export function MonthBars(props: MonthBarsProps) {
  return <>
    <MonthBarsSvg {...props} width={520} className="month-bars month-bars-wide" />
    <MonthBarsSvg {...props} width={330} className="month-bars month-bars-narrow" />
  </>;
}

function MonthBarsSvg({ months, format, label, width, className, reverse = false }: MonthBarsProps & { width: number; className: string }) {
  const top = 26;
  const base = 128;
  const left = 8;
  const max = Math.max(...months.map((month) => month.value), 1);
  const slot = (width - left * 2) / months.length;
  const barWidth = Math.min(44, slot * 0.56);
  const description = `${label}: ${months.map((month) => `${month.name} ${format(month.value)}`).join(", ")}`;
  return <svg className={className} viewBox={`0 0 ${width} 156`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
    <line x1={left} x2={width - left} y1={base} y2={base} className="month-bars-base" />
    {months.map((month, index) => {
      const current = index === months.length - 1;
      const height = month.value ? Math.max(4, (month.value / max) * (base - top)) : 0;
      const position = reverse ? months.length - 1 - index : index;
      const x = left + slot * position + (slot - barWidth) / 2;
      return <g key={month.key}>
        <title>{`${month.name}: ${format(month.value)}`}</title>
        <rect x={left + slot * position} y={top - 20} width={slot} height={base - top + 44} fill="transparent" />
        {height ? <rect x={x} y={base - height} width={barWidth} height={height} rx="4" className={current ? "bar-current" : "bar-past"} /> : null}
        {current ? <text x={x + barWidth / 2} y={base - height - 8} textAnchor="middle" className="month-bars-value">{format(month.value)}</text> : null}
        <text x={x + barWidth / 2} y={base + 20} textAnchor="middle" className={current ? "month-bars-label current" : "month-bars-label"}>{month.label}</text>
      </g>;
    })}
  </svg>;
}

export function BarList({ items, tone = "blue", label }: { items: Array<{ key: string; label: string; count: number; muted?: boolean }>; tone?: "blue" | "orange" | "green"; label: string }) {
  const max = Math.max(...items.map((item) => item.count), 1);
  return <ul className={`bar-list bar-${tone}`} aria-label={label}>
    {items.map((item) => <li key={item.key} className={item.muted ? "muted" : undefined} title={`${item.label}: ${item.count}`}>
      <span className="bar-list-label">{item.label}</span>
      <span className="bar-list-track" aria-hidden="true"><i style={{ width: `${(item.count / max) * 100}%` }} /></span>
      <b>{item.count}</b>
    </li>)}
  </ul>;
}

const RING_RADIUS = 54;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function StatusRing({ segments, centre, caption, label }: { segments: Array<{ key: string; label: string; count: number; color: string }>; centre: string; caption: string; label: string }) {
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);
  const visible = segments.filter((segment) => segment.count > 0);
  const gap = visible.length > 1 ? 3 : 0;
  let offset = 0;
  return <div className="status-ring">
    <svg viewBox="0 0 140 140" role="img" aria-label={`${label}: ${segments.map((segment) => `${segment.count} ${segment.label.toLowerCase()}`).join(", ")}`}>
      <circle cx="70" cy="70" r={RING_RADIUS} className="status-ring-track" />
      <g transform="rotate(-90 70 70)">
        {total ? visible.map((segment) => {
          const length = (segment.count / total) * RING_LENGTH;
          const arc = <circle key={segment.key} cx="70" cy="70" r={RING_RADIUS} fill="none" stroke={segment.color} strokeWidth="16" strokeDasharray={`${Math.max(length - gap, 1)} ${RING_LENGTH}`} strokeDashoffset={-offset}><title>{`${segment.label}: ${segment.count}`}</title></circle>;
          offset += length;
          return arc;
        }) : null}
      </g>
      <text x="70" y="70" textAnchor="middle" className="status-ring-value">{centre}</text>
      <text x="70" y="90" textAnchor="middle" className="status-ring-caption">{caption}</text>
    </svg>
    <ul className="status-ring-legend">
      {segments.map((segment) => <li key={segment.key}><i style={{ background: segment.color }} aria-hidden="true" />{segment.label}<b>{segment.count}</b></li>)}
    </ul>
  </div>;
}
