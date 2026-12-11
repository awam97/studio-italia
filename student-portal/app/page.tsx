import type { Metadata } from "next";
import { STANDARD_APPLICATION_PHASES } from "../lib/application-phases";
import { ITALIAN_UNIVERSITIES } from "../lib/italian-universities";
import { PROGRAMME_TOTAL, PROGRAMMES_WITH_ENGLISH } from "../lib/university-profiles";
import { isGoogleSignInConfigured } from "../lib/google-sign-in";
import { BASE_OPEN_GRAPH, SITE_BRAND, SITE_NAME, SITE_URL, absoluteUrl } from "../lib/site";
import { getTranslator } from "../lib/i18n/server";
import type { Translate } from "../lib/i18n/translate";
import LanguageSwitch from "./components/language-switch";

// The same page is served in English at / and in Arabic at /ar (proxy.ts). Each version names the other for search engines.
const HOME_PATH = { en: "/", ar: "/ar" } as const;
const homeLanguages = { en: HOME_PATH.en, ar: HOME_PATH.ar, "x-default": HOME_PATH.en };

function homeCopy(t: Translate) {
  const title = t("Study in Europe with a personal advisor");
  const description = t("Apply to universities across Europe with an advisor beside you. Choose your programme, get your documents checked, meet your advisor on video and prepare your student visa, all in one portal.");
  const brand = t.dynamic(SITE_BRAND);
  return { title, description, brand };
}

// The home page title leads with what people search for, then the brand.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  const { title, description, brand } = homeCopy(t);
  const path = HOME_PATH[t.locale];
  return {
    title: { absolute: `${title} | ${brand}` },
    description,
    alternates: { canonical: path, languages: homeLanguages },
    openGraph: { ...BASE_OPEN_GRAPH, locale: t.locale === "ar" ? "ar_AR" : "en_GB", alternateLocale: t.locale === "ar" ? ["en_GB"] : ["ar_AR"], url: path, title: `${brand}: ${title}`, description },
    twitter: { card: "summary_large_image", title: `${brand}: ${title}`, description, images: ["/og-image.jpg"] },
  };
}

// Structured data so search engines know who runs the site and what it offers.
const structuredData = (t: Translate) => ({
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
      description: homeCopy(t).description,
      areaServed: "Worldwide",
      knowsAbout: ["Studying in Europe", "European university admissions", "Student visas for Europe", "Studying in Italy", "Italian university admissions"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_BRAND,
      alternateName: SITE_NAME,
      url: absoluteUrl(HOME_PATH[t.locale]),
      inLanguage: ["en", "ar"],
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
});

// The public home page. Every number on it comes from the MUR and Universitaly data in lib/data,
// so it stays true when that data is refreshed.

const phaseCopy = {
  1: "Tell us about your studies and goals. Your advisor checks what you can apply for.",
  2: "Compare universities and programmes, then choose the ones that fit you.",
  3: "Upload each document. Your advisor reviews it and tells you what to fix.",
  4: "Prepare your study visa with a checklist and your advisor beside you.",
} as const;

// Students can apply anywhere in Europe with their advisor. Italy also has the full university guide in the portal.
const destinations: { name: Parameters<Translate>[0]; cities: Parameters<Translate>[0] }[] = [
  { name: "Germany", cities: "Berlin, Munich, Heidelberg" },
  { name: "France", cities: "Paris, Lyon, Toulouse" },
  { name: "Spain", cities: "Madrid, Barcelona, Valencia" },
  { name: "Netherlands", cities: "Amsterdam, Delft, Utrecht" },
  { name: "Austria", cities: "Vienna, Graz, Innsbruck" },
  { name: "Ireland", cities: "Dublin, Cork, Galway" },
];

// The Europe map (public/europe-map.svg) is drawn in an 800×640 box. The home page shows the part around the
// Alps (MAP_VIEW), with routes that start from home, off its south-east corner.
const MAP_WIDTH = 800;
const MAP_HEIGHT = 640;
const MAP_VIEW = "120 200 560 440";
const HOME_POINT = [700, 660] as const;
const mapRoutes: { city: Parameters<Translate>[0]; at: readonly [number, number]; bend: readonly [number, number]; main?: boolean }[] = [
  { city: "Paris", at: [237, 371], bend: [470, 470] },
  { city: "Berlin", at: [383, 309], bend: [610, 430] },
  { city: "Vienna", at: [422, 395], bend: [620, 520] },
  { city: "Milan", at: [322, 449], bend: [520, 600], main: true },
];

const portalFeatures: { title: Parameters<Translate>[0]; text: Parameters<Translate>[0]; icon: string }[] = [
  { title: "Documents checked", text: "Upload files securely and see each one approved, or exactly what to change.", icon: "M14 3H6v18h12V7zM14 3v4h4M9 14l2 2 4-4" },
  { title: "Video calls", text: "Book a time with your advisor. The Google Meet link is added for you.", icon: "M3 7h12v10H3zM15 10l6-3v10l-6-3" },
  { title: "Messages", text: "Ask your advisor anything and keep every answer in one conversation.", icon: "M4 5h16v11H9l-5 4z" },
  { title: "Payments by phase", text: "Pay for each phase online when you reach it, with a clear receipt.", icon: "M3 6h18v12H3zM3 10h18M7 15h4" },
];

function Arrow() {
  return <svg className="rtl-flip" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

function GoogleMark() {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h6a5.1 5.1 0 0 1-2.2 3.4v2.8h3.6c2.1-2 3.2-4.8 3.2-8.2z" /><path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.7l-3.6-2.8c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2v2.9A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.7 14a6.6 6.6 0 0 1 0-4.2V7H2a11 11 0 0 0 0 10z" /><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2 7l3.7 2.8C6.6 7.3 9.1 5.4 12 5.4z" /></svg>;
}

function EuropeRoutes({ t }: { t: Translate }) {
  const main = mapRoutes.find((route) => route.main)!;
  const angle = Math.atan2(main.at[1] - main.bend[1], main.at[0] - main.bend[0]) * 180 / Math.PI;
  return <>
    {mapRoutes.map((route) => <path key={route.city} className={route.main ? "home-route home-route-main" : "home-route"} d={`M${HOME_POINT[0]} ${HOME_POINT[1]} Q${route.bend[0]} ${route.bend[1]} ${route.at[0]} ${route.at[1]}`} />)}
    {mapRoutes.map((route) => <g key={route.city} className={route.main ? "home-city home-city-main" : "home-city"}>
      {route.main ? null : <circle cx={route.at[0]} cy={route.at[1]} r="5" />}
      <text x={route.at[0]} y={route.at[1] - 16} textAnchor="middle">{t(route.city)}</text>
    </g>)}
    <path className="home-plane" d="M-14 -9 L12 0 L-14 9 L-9 0 Z" transform={`translate(${main.at[0]} ${main.at[1]}) rotate(${angle.toFixed(1)})`} />
  </>;
}

export default async function HomePage() {
  const t = await getTranslator();
  const home = HOME_PATH[t.locale];
  const googleReady = isGoogleSignInConfigured();

  return <main className="home-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(t)).replace(/</g, "\\u003c") }} />
    <header className="home-nav">
      <a className="home-logo" href={home}><img src="/madavia-logo-color.svg" alt="Madavia" width={387} height={96} /></a>
      <nav aria-label={t("Main")} className="home-nav-links"><a href="#how-it-works">{t("How it works")}</a><a href="#destinations">{t("Destinations")}</a><a href="#portal">{t("Your portal")}</a></nav>
      <div className="home-nav-actions"><LanguageSwitch className="home-language" /><a className="home-nav-signin" href="/login">{t("Sign in")}</a><a className="home-button home-button-small" href="/register">{t("Create account")}</a></div>
    </header>

    <section className="home-hero">
      <div className="home-hero-copy">
        <span className="home-eyebrow">{t("Study in Europe")}</span>
        <h1>{t("Your European degree, with an advisor at every step.")}</h1>
        <p>{t("Choose where in Europe you want to study. Your advisor checks what you can apply for, reviews your documents, meets you on Google Meet and guides you all the way to your visa.")}</p>
        <div className="home-hero-actions">
          <a className="home-button" href="/register">{t("Create your student account")} <Arrow /></a>
          {googleReady ? <a className="home-button home-button-light" href="/api/auth/google/start?mode=register"><GoogleMark />{t("Continue with Google")}</a> : null}
        </div>
        <span className="home-signin-line">{t("Already have an account?")} <a href="/login">{t("Sign in")}</a></span>
      </div>
      <div className="home-hero-visual">
        <figure className="home-europe">
          <svg viewBox={MAP_VIEW} preserveAspectRatio="xMidYMid slice" role="img" aria-label={t("Map of Europe with routes from home to Milan, Berlin, Paris and Vienna")}>
            <image href="/europe-map.svg" width={MAP_WIDTH} height={MAP_HEIGHT} />
            <EuropeRoutes t={t} />
          </svg>
        </figure>
        <div className="home-call-chip" aria-hidden="true">
          <span className="home-call-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h12v10H3zM15 10l6-3v10l-6-3" /></svg></span>
          <span><strong>{t("Call with your advisor")}</strong><small>{t("Tue 15:00 · Google Meet")}</small></span>
        </div>
        <div className="home-journey-card" aria-label={t("Example application journey")}>
          <div className="home-journey-top"><span>{t("Your journey")}</span><b>{t.number(0.68, { style: "percent" })}</b></div>
          <strong>{t("Bachelor at Politecnico di Milano")}</strong>
          <span className="home-journey-bar"><i style={{ width: "68%" }} /></span>
          <ol>
            {STANDARD_APPLICATION_PHASES.map((phase, index) => <li key={phase.order} className={index < 2 ? "done" : index === 2 ? "current" : ""}>
              <i aria-hidden="true">{index < 2 ? "✓" : phase.order}</i><span>{t.dynamic(phase.name)}</span>{index === 2 ? <small>{t("Now")}</small> : null}
            </li>)}
          </ol>
        </div>
      </div>
    </section>

    <section className="home-section" id="how-it-works">
      <div className="home-section-head"><span className="home-eyebrow">{t("How it works")}</span><h2>{t("Four phases, one clear path.")}</h2></div>
      <ol className="home-steps">
        {STANDARD_APPLICATION_PHASES.map((phase) => <li key={phase.order}><b>{phase.order}</b><h3>{t.dynamic(phase.name)}</h3><p>{t(phaseCopy[phase.order])}</p></li>)}
      </ol>
    </section>

    <section className="home-section" id="destinations">
      <div className="home-section-head"><span className="home-eyebrow">{t("Destinations")}</span><h2>{t("Where in Europe will you study?")}</h2></div>
      <div className="home-destinations">
        <article className="home-dest-featured">
          <div className="home-dest-title"><h3>{t("Italy")}</h3><span className="home-dest-tag home-dest-tag-live">{t("Full guide")}</span></div>
          <span className="home-dest-cities">{t("Milan, Rome, Bologna, Turin and more")}</span>
          <p>{t("Every university and programme in your portal, with fees, scholarships, admissions and student housing.")}</p>
          <dl className="home-dest-stats">
            <div><dt>{t("Universities")}</dt><dd>{ITALIAN_UNIVERSITIES.length}</dd></div>
            <div><dt>{t("Programmes")}</dt><dd>{t.number(PROGRAMME_TOTAL)}</dd></div>
            <div><dt>{t("Taught in English")}</dt><dd>{t.number(PROGRAMMES_WITH_ENGLISH)}</dd></div>
          </dl>
          <a className="home-button home-button-orange" href="/register">{t("Browse universities")} <Arrow /></a>
        </article>
        <ul className="home-dest-grid">
          {destinations.map((destination) => <li key={destination.name}>
            <h3>{t(destination.name)}</h3><p>{t(destination.cities)}</p>
          </li>)}
          <li className="home-dest-more"><p>{t("Somewhere else in Europe? Your advisor helps you apply to any country.")}</p><a href="/register">{t("Start your application")} <Arrow /></a></li>
        </ul>
      </div>
    </section>

    <section className="home-section" id="portal">
      <div className="home-section-head"><span className="home-eyebrow">{t("Your portal")}</span><h2>{t("Everything in one place.")}</h2></div>
      <ul className="home-features">
        {portalFeatures.map((feature) => <li key={feature.title}>
          <span className="home-feature-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={feature.icon} /></svg></span>
          <h3>{t(feature.title)}</h3><p>{t(feature.text)}</p>
        </li>)}
      </ul>
    </section>

    <section className="home-closing">
      <svg className="home-closing-map" viewBox={MAP_VIEW} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <image href="/europe-map.svg" width={MAP_WIDTH} height={MAP_HEIGHT} />
        <EuropeRoutes t={t} />
      </svg>
      <div>
        <h2>{t("Your European chapter starts here.")}</h2>
        <p>{t("Create your account in a minute. Your advisor takes it from there.")}</p>
        <div className="home-closing-actions"><a className="home-button home-button-orange" href="/register">{t("Create your student account")}</a><a className="home-button home-button-ghost" href="/login">{t("Sign in")}</a></div>
      </div>
    </section>

    <footer className="home-footer">
      <div className="home-footer-brand"><a className="home-logo home-logo-white" href={home}><img src="/madavia-logo-white.svg" alt="Madavia" width={387} height={96} /></a><p>{t("Guiding students toward their study future in Europe.")}</p></div>
      <div className="home-footer-column"><strong>{t("Explore")}</strong><a href="#how-it-works">{t("How it works")}</a><a href="#destinations">{t("Destinations")}</a><a href="#portal">{t("Your portal")}</a></div>
      <div className="home-footer-column"><strong>{t("Account")}</strong><a href="/register">{t("Create account")}</a><a href="/login">{t("Sign in")}</a><a href="/forgot-password">{t("Forgot password")}</a></div>
      <div className="home-footer-column"><strong>{t("Legal")}</strong><a href="/privacy">{t("Privacy policy")}</a><LanguageSwitch className="home-footer-language" /><span>© {new Date().getFullYear()} Madavia</span></div>
    </footer>
  </main>;
}
