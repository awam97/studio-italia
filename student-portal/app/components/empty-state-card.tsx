import Icon, { type IconName } from "./portal-icon";

type EmptyStateCardProps = {
  /** Kept for callers; the redesign shows icon, title, one line and one action. */
  eyebrow?: string;
  icon?: IconName;
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
  compact?: boolean;
};

export default function EmptyStateCard({ icon = "documents", title, description, actionHref, actionLabel, compact = false }: EmptyStateCardProps) {
  return <article className={`portal-card empty-state-card empty-pattern ${compact ? "compact" : ""}`}>
    <span className="empty-pattern-icon" aria-hidden="true"><Icon name={icon} size={22} /></span>
    <strong>{title}</strong>
    <p>{description}</p>
    {actionHref && actionLabel ? <a className="primary-button" href={actionHref}>{actionLabel}</a> : null}
  </article>;
}
