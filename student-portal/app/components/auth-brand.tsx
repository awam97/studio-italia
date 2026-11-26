import { STANDARD_APPLICATION_PHASES } from "../../lib/application-phases";

/** Navy side panel shared by sign in, register and the account-help screens. */
export default function AuthBrand() {
  return <aside className="auth-brand">
    <a className="auth-logo" href="/" aria-label="Studio in Italia home"><img src="/Studio-in-Italia-White.png" alt="Studio in Italia" /></a>
    <div className="auth-brand-copy">
      <h2>Study in Italy, one clear step at a time.</h2>
      <ol className="auth-brand-phases">{STANDARD_APPLICATION_PHASES.map((phase) => <li key={phase.order}><span>{phase.order}</span>{phase.name}</li>)}</ol>
      <ul className="auth-brand-facts"><li>One advisor for every student</li><li>Official MUR university data</li></ul>
    </div>
  </aside>;
}
