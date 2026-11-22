const features = [
  ["01", "Application journey", "See every phase, requirement, and next step in one clear timeline."],
  ["02", "Document review", "Upload your files securely and follow advisor feedback in real time."],
  ["03", "Advisor support", "Book calls, exchange messages, and keep your entire process organized."],
] as const;

export default function HomePage() {
  return <main className="landing-page">
    <nav className="landing-nav"><a className="landing-logo" href="/"><img src="/Studio-in-Italia-White.png" alt="Studio in Italia" /></a><div><a className="landing-nav-link" href="#how-it-works">How it works</a><a className="landing-nav-link" href="/login">Sign in</a><a className="landing-nav-cta" href="/register">Start your journey</a></div></nav>
    <section className="landing-hero"><div className="landing-hero-copy"><span className="eyebrow">Study in Italy · guided with confidence</span><h1>Your Italy study journey, in one place.</h1><p>From your first application to your final step, Studio Italia keeps your documents, advisor guidance, appointments, and payments clear and secure.</p><div className="landing-actions"><a className="primary-button" href="/register">Start your journey <span>→</span></a><a className="landing-text-link" href="/login">Already have an account? Sign in</a></div><div className="landing-trust"><span>✓ Secure student portal</span><span>✓ Personal advisor support</span></div></div><div className="landing-hero-panel"><span className="phase-eyebrow">YOUR NEXT STEP</span><strong>Application journey</strong><div className="landing-progress"><span><i style={{ width: "68%" }} /></span><b>68%</b></div><div className="landing-phase-list"><div className="complete"><span>✓</span><p><strong>Profile and documents</strong><small>Completed</small></p></div><div className="current"><span>2</span><p><strong>University application</strong><small>In progress</small></p></div><div><span>3</span><p><strong>Visa preparation</strong><small>Coming next</small></p></div></div></div></section>
    <section className="landing-intro" id="how-it-works"><span className="eyebrow">A clearer way forward</span><h2>Everything you need to move ahead.</h2><p>One focused workspace for students and the advisors guiding them.</p></section>
    <section className="landing-history"><div><span className="eyebrow">A tradition of learning</span><h2>Build your future in places shaped by centuries of knowledge.</h2><p>Italy's universities combine academic tradition, international opportunity, and a way of life that makes every step memorable.</p><a className="primary-button" href="/register">Explore your options <span>→</span></a></div></section>
    <section className="landing-feature-grid">{features.map(([number, title, description]) => <article className="landing-feature" key={number}><span>{number}</span><h3>{title}</h3><p>{description}</p></article>)}</section>
    <section className="landing-history landing-history-secondary"><div><span className="eyebrow">Your Italian chapter</span><h2>Choose a path with room to grow.</h2><p>Let your advisor help you turn a university ambition into a clear, manageable plan.</p></div></section>
    <section className="landing-bottom"><div><span className="eyebrow">Ready when you are</span><h2>Make your next step count.</h2></div><a className="primary-button" href="/register">Create your student account <span>→</span></a></section>
    <footer className="landing-footer"><span>© 2026 Studio Italia</span><span>Study agency portal for Italy applications</span></footer>
  </main>;
}
