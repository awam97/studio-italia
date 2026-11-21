type StudentGuideProps = {
  title: string;
  description: string;
  steps: string[];
  actionHref?: string;
  actionLabel?: string;
};

export default function StudentGuide({ title, description, steps, actionHref, actionLabel }: StudentGuideProps) {
  return <aside className="portal-card student-guide">
    <span className="phase-eyebrow">GUIDE</span>
    <h2>{title}</h2>
    <p>{description}</p>
    <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
    {actionHref && actionLabel ? <a className="secondary-button" href={actionHref}>{actionLabel} →</a> : null}
  </aside>;
}
