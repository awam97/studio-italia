"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="phase-page"><section className="phase-card error-card"><span className="eyebrow">Studio Italia · Portal</span><h1>Something went wrong</h1><p>We could not load this page. Try again, or return to the sign-in screen if the problem continues.</p><div className="error-actions"><button className="primary-button" type="button" onClick={() => reset()}>Try again</button><a className="secondary-button" href="/login">Return to sign in</a></div></section></main>;
}
