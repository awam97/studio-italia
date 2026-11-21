export type AdvisorGuideProps = { title: string; description: string; steps: string[] };

export default function AdvisorGuide({ title, description, steps }: AdvisorGuideProps) {
  return <aside className="portal-card advisor-guide"><span className="phase-eyebrow">ADVISOR GUIDE</span><h2>{title}</h2><p>{description}</p><ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol></aside>;
}
