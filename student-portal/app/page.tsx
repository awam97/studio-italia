import type { Metadata } from "next";
import Image from "next/image";
import { STANDARD_APPLICATION_PHASES } from "../lib/application-phases";
import { ITALIAN_UNIVERSITIES } from "../lib/italian-universities";
import { ITALY_MAP_HEIGHT, ITALY_MAP_WIDTH, ITALY_REGION_PATHS } from "../lib/italy-map-data";
import { PROGRAMME_TOTAL, PROGRAMMES_WITH_ENGLISH, getProgrammeOptions } from "../lib/university-profiles";
import { isGoogleSignInConfigured } from "../lib/google-sign-in";
import CategoryIcon from "./components/programme-category";
import { regions } from "./components/study-destinations";
import { BASE_OPEN_GRAPH, SITE_BRAND, SITE_NAME, SITE_URL, absoluteUrl } from "../lib/site";

const homeTitle = "Study in Italy with a personal advisor";
const homeDescription = `Apply to Italy's ${ITALIAN_UNIVERSITIES.length} universities with an advisor beside you. Compare ${new Intl.NumberFormat("en-GB").format(PROGRAMME_TOTAL)} bachelor and master programmes, ${new Intl.NumberFormat("en-GB").format(PROGRAMMES_WITH_ENGLISH)} of them taught in English, and manage documents, calls and your visa in one portal.`;

// The home page title leads with what people search for, then the brand.
export const metadata: Metadata = {
  title: { absolute: `${homeTitle} | ${SITE_BRAND}` },
  description: homeDescription,
  alternates: { canonical: "/" },
  openGraph: { ...BASE_OPEN_GRAPH, url: "/", title: `${SITE_BRAND}: ${homeTitle}`, description: homeDescription },
  twitter: { card: "summary_large_image", title: `${SITE_BRAND}: ${homeTitle}`, description: homeDescription, images: ["/og-image.jpg"] },
};

// Structured data so search engines know who runs the site and what it offers.
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_BRAND,
      alternateName: SITE_NAME,
      url: absoluteUrl("/"),
      logo: absoluteUrl("/icon.png"),
      image: absoluteUrl("/og-image.jpg"),
      description: homeDescription,
      areaServed: "Worldwide",
      knowsAbout: ["Studying in Italy", "Italian university admissions", "Italian study visas"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_BRAND,
      alternateName: SITE_NAME,
      url: absoluteUrl("/"),
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

// The public home page. Every number on it comes from the MUR and Universitaly data in lib/data,
// so it stays true when that data is refreshed.

const phaseCopy: Record<number, string> = {
  1: "Tell us about your studies and goals. Your advisor checks what you can apply for.",
  2: "Compare universities and programmes, then choose the ones that fit you.",
  3: "Upload each document. Your advisor reviews it and tells you what to fix.",
  4: "Prepare your study visa with a checklist and your advisor beside you.",
};

const featured = [
  { university: "Università degli studi di Roma La Sapienza", shortName: "Sapienza University of Rome", title: "Applied Computer Science and Artificial Intelligence" },
  { university: "Politecnico di Torino", shortName: "Politecnico di Torino", title: "Automotive Engineering" },
  { university: "Università degli Studi di Bologna", shortName: "University of Bologna", title: "Economics and Finance" },
];

const levelLabel = { BACHELOR: "Bachelor", MASTER: "Master", SINGLE_CYCLE: "Single-cycle degree" } as const;

const portalFeatures = [
  { title: "Documents checked", text: "Upload files securely and see each one approved, or exactly what to change.", icon: "M14 3H6v18h12V7zM14 3v4h4M9 14l2 2 4-4" },
  { title: "Video calls", text: "Book a time with your advisor. The Google Meet link is added for you.", icon: "M3 7h12v10H3zM15 10l6-3v10l-6-3" },
  { title: "Messages", text: "Ask your advisor anything and keep every answer in one conversation.", icon: "M4 5h16v11H9l-5 4z" },
  { title: "Payments by phase", text: "Pay for each phase online when you reach it, with a clear receipt.", icon: "M3 6h18v12H3zM3 10h18M7 15h4" },
];

function shade(count: number) {
  if (count >= 12) return "#1f4f86";
  if (count >= 6) return "#5f86b5";
  if (count >= 3) return "#9db7d6";
  return "#d6e2ef";
}

function Arrow() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

function GoogleMark() {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h6a5.1 5.1 0 0 1-2.2 3.4v2.8h3.6c2.1-2 3.2-4.8 3.2-8.2z" /><path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.7l-3.6-2.8c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2v2.9A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.7 14a6.6 6.6 0 0 1 0-4.2V7H2a11 11 0 0 0 0 10z" /><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2 7l3.7 2.8C6.6 7.3 9.1 5.4 12 5.4z" /></svg>;
}

export default function HomePage() {
  const numberFormat = new Intl.NumberFormat("en-GB");
  const googleReady = isGoogleSignInConfigured();
  const programmes = featured.flatMap(({ university, shortName, title }) => {
    const option = getProgrammeOptions(university).find((item) => item.language === "EN" && (item.nameEn ?? item.name) === title);
    return option ? [{ ...option, title, shortName }] : [];
  });
  const regionCounts = regions.map((region) => ({ id: region.id, name: region.name, count: region.universities.length }));
  const topRegions = [...regionCounts].sort((left, right) => right.count - left.count).slice(0, 3);
  const mapLabel = `Map of Italy shaded by number of universities per region: ${topRegions.map((region) => `${region.name} ${region.count}`).join(", ")}`;

  return <main className="home-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    <header className="home-nav">
      <a className="home-logo" href="/"><img src="/Studio-in-Italia-White.png" alt="Studio in Italia" width={720} height={200} /></a>
      <nav aria-label="Main" className="home-nav-links"><a href="#how-it-works">How it works</a><a href="#universities">Universities</a><a href="#portal">Your portal</a></nav>
      <div className="home-nav-actions"><a className="home-nav-signin" href="/login">Sign in</a><a className="home-button home-button-small" href="/register">Create account</a></div>
    </header>

    <section className="home-hero">
      <div className="home-hero-copy">
        <span className="home-eyebrow">Study in Italy</span>
        <h1>Your Italian degree, with an advisor at every step.</h1>
        <p>Pick from thousands of programmes at Italy&apos;s {ITALIAN_UNIVERSITIES.length} universities. Your advisor reviews your documents, meets you on Google Meet and guides you all the way to your visa.</p>
        <div className="home-hero-actions">
          <a className="home-button" href="/register">Create your student account <Arrow /></a>
          {googleReady ? <a className="home-button home-button-light" href="/api/auth/google/start?mode=register"><GoogleMark />Continue with Google</a> : null}
        </div>
        <span className="home-signin-line">Already have an account? <a href="/login">Sign in</a></span>
      </div>
      <div className="home-hero-visual">
        <Image className="home-hero-photo" src="/historical-university-courtyard.jpg" alt="Arcaded courtyard of a historic Italian university" width={1536} height={1024} priority sizes="(max-width: 900px) 100vw, 540px" />
        <div className="home-call-chip" aria-hidden="true">
          <span className="home-call-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h12v10H3zM15 10l6-3v10l-6-3" /></svg></span>
          <span><strong>Call with your advisor</strong><small>Tue 15:00 · Google Meet</small></span>
        </div>
        <div className="home-journey-card" aria-label="Example application journey">
          <div className="home-journey-top"><span>Your journey</span><b>68%</b></div>
          <strong>Bachelor at Politecnico di Milano</strong>
          <span className="home-journey-bar"><i style={{ width: "68%" }} /></span>
          <ol>
            {STANDARD_APPLICATION_PHASES.map((phase, index) => <li key={phase.order} className={index < 2 ? "done" : index === 2 ? "current" : ""}>
              <i aria-hidden="true">{index < 2 ? "✓" : phase.order}</i><span>{phase.name}</span>{index === 2 ? <small>Now</small> : null}
            </li>)}
          </ol>
        </div>
      </div>
    </section>

    <section className="home-numbers" aria-label="In numbers">
      <div><strong>{ITALIAN_UNIVERSITIES.length}</strong><span>Italian universities</span></div>
      <div><strong>{numberFormat.format(PROGRAMME_TOTAL)}</strong><span>Bachelor and master programmes</span></div>
      <div><strong>{numberFormat.format(PROGRAMMES_WITH_ENGLISH)}</strong><span>Taught in English, fully or in part</span></div>
      <div><strong>{regions.length}</strong><span>Regions, from Milan to Palermo</span></div>
    </section>
    <p className="home-numbers-source">Official data from the Italian Ministry of University (MUR) and Universitaly.</p>

    <section className="home-section" id="how-it-works">
      <div className="home-section-head"><span className="home-eyebrow">How it works</span><h2>Four phases, one clear path.</h2></div>
      <ol className="home-steps">
        {STANDARD_APPLICATION_PHASES.map((phase) => <li key={phase.order}><b>{phase.order}</b><h3>{phase.name}</h3><p>{phaseCopy[phase.order]}</p></li>)}
      </ol>
    </section>

    <section className="home-explore" id="universities">
      <div className="home-explore-copy">
        <span className="home-eyebrow">Universities and programmes</span>
        <h2>Find the place that fits you.</h2>
        <p>Search every programme by subject, city or language, and open a full profile for each university: fees, scholarships, admissions and student housing.</p>
        <ul className="home-programmes">
          {programmes.map((programme) => <li key={programme.id}>
            <CategoryIcon classCode={programme.classCode} size={40} />
            <p><strong>{programme.title}</strong><small>{programme.shortName} · {levelLabel[programme.level]} · {programme.years} years</small></p>
            <span className="home-tag">English</span>
          </li>)}
        </ul>
        <div className="home-explore-actions"><a className="home-button home-button-orange" href="/register">Browse universities <Arrow /></a><span>With your student account</span></div>
      </div>
      <figure className="home-map">
        <svg viewBox={`0 0 ${ITALY_MAP_WIDTH} ${ITALY_MAP_HEIGHT}`} role="img" aria-label={mapLabel}>
          {regionCounts.map((region) => ITALY_REGION_PATHS[region.id] ? <path key={region.id} d={ITALY_REGION_PATHS[region.id]} fill={shade(region.count)}><title>{`${region.name}: ${region.count} ${region.count === 1 ? "university" : "universities"}`}</title></path> : null)}
        </svg>
        <figcaption><span>Universities per region</span><span className="home-map-scale" aria-hidden="true"><i style={{ background: shade(1) }} /><i style={{ background: shade(3) }} /><i style={{ background: shade(6) }} /><i style={{ background: shade(12) }} /></span><span>1 to {topRegions[0]?.count}</span></figcaption>
      </figure>
    </section>

    <section className="home-section" id="portal">
      <div className="home-section-head"><span className="home-eyebrow">Your portal</span><h2>Everything in one place.</h2></div>
      <ul className="home-features">
        {portalFeatures.map((feature) => <li key={feature.title}>
          <span className="home-feature-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={feature.icon} /></svg></span>
          <h3>{feature.title}</h3><p>{feature.text}</p>
        </li>)}
      </ul>
    </section>

    <section className="home-closing">
      <Image className="home-closing-photo" src="/historical-university-courtyard.jpg" alt="" width={1536} height={1024} sizes="100vw" />
      <div>
        <h2>Your Italian chapter starts here.</h2>
        <p>Create your account in a minute. Your advisor takes it from there.</p>
        <div className="home-closing-actions"><a className="home-button home-button-orange" href="/register">Create your student account</a><a className="home-button home-button-ghost" href="/login">Sign in</a></div>
      </div>
    </section>

    <footer className="home-footer">
      <div className="home-footer-brand"><a className="home-logo home-logo-white" href="/"><img src="/Studio-in-Italia-White.png" alt="Studio in Italia" width={720} height={200} /></a><p>Guiding students toward their Italian study future.</p></div>
      <div className="home-footer-column"><strong>Explore</strong><a href="#how-it-works">How it works</a><a href="#universities">Universities</a><a href="#portal">Your portal</a></div>
      <div className="home-footer-column"><strong>Account</strong><a href="/register">Create account</a><a href="/login">Sign in</a><a href="/forgot-password">Forgot password</a></div>
      <div className="home-footer-column"><strong>Legal</strong><a href="/privacy">Privacy policy</a><span>© {new Date().getFullYear()} Studio in Italia</span></div>
    </footer>
  </main>;
}
