import Link from "next/link";
import type { FeeBand, UniversityProfile } from "../../lib/university-profiles";
import { ENTRY_REQUIREMENTS, SCHOLARSHIP_RULES, type GuideItem } from "../../lib/admissions-guide";
import { UNIVERSITY_TYPE_LABELS } from "../../lib/study-catalog";
import { regions } from "./study-destinations";
import ProgrammeExplorer from "./programme-explorer";
import OfficialCalls from "./official-calls";
import { getOfficialCalls } from "../../lib/official-calls";
import Icon from "./portal-icon";
import InfoTip from "./info-tip";
import { Tabs } from "./compact-ui";
import { getTranslator } from "../../lib/i18n/server";
import type { Translate } from "../../lib/i18n/translate";

const BAND_LABELS = { none: "€0", upTo1000: "Up to €1,000", upTo2000: "€1,000–2,000", upTo3000: "€2,000–3,000", upTo5000: "€3,000–5,000", upTo10000: "€5,000–10,000", over10000: "Over €10,000" } as const satisfies Record<FeeBand, string>;
const USTAT_FEES = "https://dati-ustat.mur.gov.it/dataset/2025-contribuzione-e-interventi-atenei";
const USTAT_DSU = "https://dati-ustat.mur.gov.it/dataset/2025-diritto-allo-studio-universitario-dsu-regionale";

function Guide({ items, t }: { items: GuideItem[]; t: Translate }) {
  return <div className="profile-guide accordion">{items.map((item) => <details key={item.title}><summary>{t.dynamic(item.title)}</summary><p>{t.dynamic(item.detail)}</p><a href={item.source.url} target="_blank" rel="noreferrer">{t.dynamic(item.source.label)} <Icon name="external" size={12} /></a></details>)}</div>;
}

function SectionHead({ title, children, t }: { title: string; children?: React.ReactNode; t: Translate }) {
  return <div className="card-heading section-head-quiet"><h2 className="sr-only">{title}</h2>{children ? <InfoTip label={t("About {topic}", { topic: t.locale === "en" ? title.toLowerCase() : title })} align="right">{children}</InfoTip> : null}</div>;
}

function Figure({ value, label }: { value: string; label: string }) {
  return <div className="profile-figure"><strong>{value}</strong><span>{label}</span></div>;
}

export default async function UniversityProfileView({ profile, backHref, applyHref, applyBase, initialProgrammeId }: { profile: UniversityProfile; backHref: string; applyHref?: string; applyBase?: string; initialProgrammeId?: string }) {
  const [t, officialCalls] = await Promise.all([getTranslator(), getOfficialCalls(profile.university)]);
  const euro = (value: number) => t.number(value, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const count = (value: number) => t.number(value);
  const { university, programmes, facts, housing } = profile;
  const region = regions.find((item) => item.murName === university.region);
  const english = programmes.filter((programme) => programme.language !== "IT").length;
  const bands = facts.fees?.studentsByBand ?? {};
  const bandTotal = Object.values(bands).reduce((sum, value) => sum + (value ?? 0), 0);
  const dsu = facts.dsu;

  return <div className="university-profile">
    <nav className="profile-crumbs" aria-label={t("Breadcrumb")}>
      <Link href={backHref}>{t("Study destinations")}</Link><Icon name="chevronRight" size={14} />
      {region ? <><Link href={`${backHref}?region=${region.id}`}>{t.dynamic(region.name)}</Link><Icon name="chevronRight" size={14} /></> : null}
      <span aria-current="page">{university.city}</span>
    </nav>
    <div className="profile-header">
      <div>
        <h1>{university.name}</h1>
        <div className="profile-chips"><span className="chip chip-grey"><Icon name="pin" size={12} strokeWidth={2} />{university.city}</span><span className="chip chip-grey">{t.dynamic(region?.name ?? university.region)}</span><span className={`chip ${university.type === "PUBLIC" ? "chip-blue" : "chip-grey"}`}>{t.dynamic(UNIVERSITY_TYPE_LABELS[university.type])}</span></div>
      </div>
      {applyHref ? <a className="primary-button profile-apply" href={applyHref}><Icon name="plus" size={16} />{t("Start an application")}</a> : null}
    </div>
    <div className="stat-strip profile-strip">
      <div className="stat-strip-item"><small>{t("Degree programmes")}</small><strong>{count(programmes.length)}</strong></div>
      <div className="stat-strip-item"><small>{t("Taught in English")}</small><strong>{count(english)}</strong></div>
      {facts.fees?.averagePaid ? <div className="stat-strip-item"><small>{t("Average fee paid, per year")}</small><strong>{euro(facts.fees.averagePaid)}</strong></div> : null}
      {dsu?.averageScholarship ? <div className="stat-strip-item"><small>{t("Average DSU scholarship")}</small><strong>{euro(dsu.averageScholarship)}</strong></div> : null}
    </div>
    <section className="portal-card profile-tabs-card university-tabs">
      <Tabs label={t("University details")} tabs={[
        { id: "programmes", label: t("Programmes"), count: programmes.length, content: <section className="profile-section">
        <ProgrammeExplorer programmes={programmes} universityType={university.type} universityName={university.name} initialProgrammeId={initialProgrammeId} applyBase={applyBase} />
      </section> },
        { id: "fees", label: t("Fees"), content: <section className="profile-section">
        <SectionHead t={t} title={facts.fees ? t("What students paid, 2024/25") : t("Fees")}><p>{university.type === "PUBLIC" ? t("State universities charge by family income (ISEE), so the fee depends on the student. Students who cannot document family income pay the top fee, and many universities set a flat fee for non-EU applicants.") : t("Private universities set their own fees, sometimes with income-based reductions.")} {t("The exact ISEE bands are in the university's yearly fee regulations.")}</p><p>{t("Source:")} <a href={USTAT_FEES} target="_blank" rel="noreferrer">MUR USTAT, Contribuzione e interventi atenei 2025</a> {t("(academic year 2024/25).")}</p></SectionHead>
          {facts.fees ? <>
          <div className="profile-figures">
          {facts.fees.averagePaid ? <Figure value={euro(facts.fees.averagePaid)} label={t("average, fee-paying students")} /> : null}
          {facts.fees.averageAllStudents ? <Figure value={euro(facts.fees.averageAllStudents)} label={t("average, all students")} /> : null}
          {facts.fees.noTaxAreaStudents ? <Figure value={count(facts.fees.noTaxAreaStudents)} label={t("paid nothing (no-tax area)")} /> : null}
          </div>
          {bandTotal > 0 && <div className="fee-bands" aria-label={t("Students by yearly fee paid")}><span className="lab">{t("Students by yearly fee")}</span>{(Object.keys(BAND_LABELS) as FeeBand[]).filter((band) => bands[band]).map((band) => {
          const share = ((bands[band] ?? 0) / bandTotal) * 100;
          return <div className="fee-band" key={band}><span>{t(BAND_LABELS[band])}</span><i><b style={{ width: `${Math.max(share, 1)}%` }} /></i><small>{share < 1 ? "<1%" : t.number(Math.round(share) / 100, { style: "percent" })}</small></div>;
          })}</div>}
          <p className="profile-note muted-line">{university.type === "PUBLIC" ? t("Fees depend on family income (ISEE). Without income documents, students pay the top fee.") : t("Private universities set their own fees.")}</p>
          </> : <p className="profile-empty">{t("MUR has no fee data for this school.")}</p>}
      </section> },
        { id: "scholarships", label: t("Scholarships"), content: <section className="profile-section">
        <SectionHead t={t} title={t("Grants and support")}><p>{t("Source:")} <a href={USTAT_DSU} target="_blank" rel="noreferrer">MUR USTAT, DSU Regionale 2025</a> {t("(scholarships for 2024/25, spending for 2024).")}</p></SectionHead>
        {dsu ? <>
          <div className="profile-agency"><span>{t("Regional right-to-study:")} <strong>{dsu.agency}</strong></span><a href="https://www.universitaly.it/it/borse-studio/enti-diritto-studio" target="_blank" rel="noreferrer">{t("Regional agencies")} <Icon name="external" size={12} /></a></div>
          <div className="profile-figures">
          {dsu.applications ? <Figure value={count(dsu.applications)} label={t("applications")} /> : null}
          {dsu.awarded ? <Figure value={count(dsu.awarded)} label={dsu.awardedNonEu ? t("awarded · {count} non-EU", { count: count(dsu.awardedNonEu) }) : t("awarded")} /> : null}
          {dsu.averageScholarship ? <Figure value={euro(dsu.averageScholarship)} label={t("average amount")} /> : null}
          </div>
          </> : <p className="profile-empty">{t("No regional DSU data for this school.")}</p>}
        {facts.universityAid?.scholarships ? <p className="profile-note"><strong>{t("University awards:")}</strong> {t("{count} scholarships paid from the university's own or MUR funds in 2024/25.", { count: count(facts.universityAid.scholarships) })}</p> : null}
        <h3 className="official-calls-title">{t("Scholarship calls and deadlines")}</h3>
        <OfficialCalls t={t} views={officialCalls.scholarships} emptyText={t("No scholarship calls have been collected for this university yet.")} />
        <Guide t={t} items={SCHOLARSHIP_RULES} />
      </section> },
        { id: "admissions", label: t("Admissions"), content: <section className="profile-section">
        <SectionHead t={t} title={t("Entry requirements and deadlines")}><p>{t("Sources: Universitaly procedures for international students and the MUR admission decrees for 2026/27.")}</p></SectionHead>
        <h3 className="official-calls-title">{t("Calls for applications")}</h3>
        <OfficialCalls t={t} views={officialCalls.admissions} emptyText={t("No calls have been collected for this university yet. Each programme's admission route is in the Programmes tab.")} />
        <div className="profile-callout"><Icon name="graduation" size={18} /><span>{t("Each programme has its own admission route (entrance test, IMAT, semestre filtro). Open one in the Programmes tab to see it.")}</span></div>
        <Guide t={t} items={ENTRY_REQUIREMENTS} />
      </section> },
        { id: "housing", label: t("Housing"), content: <section className="profile-section">
        <SectionHead t={t} title={t("Student housing")}><p>{t("DSU beds go first to scholarship winners living away from home. Most international students rent privately, so start looking as soon as the visa is approved. MUR does not publish an official cost of living by city; the DSU scholarship for students away from home is the official benchmark for a year's costs.")}</p><p>{t("Source:")} <a href={USTAT_DSU} target="_blank" rel="noreferrer">MUR USTAT, DSU Regionale 2025</a> · <a href="https://dati-ustat.mur.gov.it/dataset/2025-collegi-universitari" target="_blank" rel="noreferrer">Collegi Universitari 2025</a>, {t("beds at 1 November 2025.")}</p></SectionHead>
        {housing.length ? <div className="programme-table-wrap"><table className="data-table housing-table"><thead><tr><th>{t("Town")}</th><th className="num">{t("DSU residence beds")}</th><th className="num">{t("University college beds")}</th></tr></thead><tbody>{housing.map((item) => <tr key={item.city}><td>{item.city}</td><td className="num">{item.dsuBeds ? count(item.dsuBeds) : "–"}</td><td className="num">{item.collegeBeds ? count(item.collegeBeds) : "–"}</td></tr>)}</tbody></table></div> : <p className="profile-empty">{t("No public student residences are recorded in this university's towns.")}</p>}
        {(dsu?.housingAssigned || facts.universityAid?.housingPlaces) ? <p className="profile-note">{dsu?.housingAssigned ? `${t("{count} DSU beds went to this university's students in 2024/25.", { count: count(dsu.housingAssigned) })} ` : ""}{facts.universityAid?.housingPlaces ? t("The university also runs or contracts {count} residence places of its own.", { count: count(facts.universityAid.housingPlaces) }) : ""}</p> : null}
      </section> },
      ]} />
    </section>
  </div>;
}
