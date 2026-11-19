type EmptyStateCardProps = {
  eyebrow?: string;
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
  compact?: boolean;
};

export default function EmptyStateCard({ eyebrow = "NO RECORDS", title, description, actionHref, actionLabel, compact = false }: EmptyStateCardProps) {
  return <article className={`portal-card empty-state-card ${compact ? "compact" : ""}`}>
    <span className="empty-state-icon" aria-hidden="true">—</span>
    <div>
      <span className="phase-eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <p>{description}</p>
      {actionHref && actionLabel ? <a className="secondary-button" href={actionHref}>{actionLabel}</a> : null}
    </div>
  </article>;
}
