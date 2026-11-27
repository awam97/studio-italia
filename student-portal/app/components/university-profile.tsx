import Link from "next/link";
import type { FeeBand, UniversityProfile } from "../../lib/university-profiles";
import { ENTRY_REQUIREMENTS, SCHOLARSHIP_RULES, type GuideItem } from "../../lib/admissions-guide";
import { UNIVERSITY_TYPE_LABELS } from "../../lib/study-catalog";
import { regions } from "./study-destinations";
import ProgrammeExplorer from "./programme-explorer";
import Icon from "./portal-icon";
import InfoTip from "./info-tip";
import { Tabs } from "./compact-ui";

const euro = (value: number) => `€${value.toLocaleString("en-GB")}`;
const count = (value: number) => value.toLocaleString("en-GB");
const BAND_LABELS: Record<FeeBand, string> = { none: "€0", upTo1000: "Up to €1,000", upTo2000: "€1,000–2,000", upTo3000: "€2,000–3,000", upTo5000: "€3,000–5,000", upTo10000: "€5,000–10,000", over10000: "Over €10,000" };
const USTAT_FEES = "https://dati-ustat.mur.gov.it/dataset/2025-contribuzione-e-interventi-atenei";
const USTAT_DSU = "https://dati-ustat.mur.gov.it/dataset/2025-diritto-allo-studio-universitario-dsu-regionale";

function Guide({ items }: { items: GuideItem[] }) {
  return <div className="profile-guide accordion">{items.map((item) => <details key={item.title}><summary>{item.title}</summary><p>{item.detail}</p><a href={item.source.url} target="_blank" rel="noreferrer">{item.source.label} <Icon name="external" size={12} /></a></details>)}</div>;
}

function SectionHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="card-heading"><h2>{title}</h2>{children ? <InfoTip label={`About ${title.toLowerCase()}`} align="right">{children}</InfoTip> : null}</div>;
}

function Figure({ value, label }: { value: string; label: string }) {
  return <div className="profile-figure"><strong>{value}</strong><span>{label}</span></div>;
}

export default function UniversityProfileView({ profile, backHref, applyHref, applyBase, initialProgrammeId }: { profile: UniversityProfile; backHref: string; applyHref?: string; applyBase?: string; initialProgrammeId?: string }) {
  const { university, programmes, facts, housing } = profile;
  const region = regions.find((item) => item.murName === university.region);
  const english = programmes.filter((programme) => programme.language !== "IT").length;
  const bands = facts.fees?.studentsByBand ?? {};
  const bandTotal = Object.values(bands).reduce((sum, value) => sum + (value ?? 0), 0);
  const dsu = facts.dsu;

  return <div className="university-profile">
    <nav className="profile-crumbs" aria-label="Breadcrumb">
      <Link href={backHref}>Study destinations</Link><Icon name="chevronRight" size={14} />
      {region ? <><Link href={`${backHref}?region=${region.id}`}>{region.name}</Link><Icon name="chevronRight" size={14} /></> : null}
      <span aria-current="page">{university.city}</span>
    </nav>
    <div className="profile-header">
      <div>
        <h1>{university.name}</h1>
        <div className="profile-chips"><span className="chip chip-grey"><Icon name="pin" size={12} strokeWidth={2} />{university.city}</span><span className="chip chip-grey">{region?.name ?? university.region}</span><span className={`chip ${university.type === "PUBLIC" ? "chip-blue" : "chip-grey"}`}>{UNIVERSITY_TYPE_LABELS[university.type]}</span></div>
      </div>
      {applyHref ? <a className="primary-button profile-apply" href={applyHref}><Icon name="plus" size={16} />Start an application</a> : null}
    </div>
    <div className="stat-strip profile-strip">
      <div className="stat-strip-item"><small>Degree programmes</small><strong>{count(programmes.length)}</strong></div>
      <div className="stat-strip-item"><small>Taught in English</small><strong>{count(english)}</strong></div>
      {facts.fees?.averagePaid ? <div className="stat-strip-item"><small>Average fee paid, per year</small><strong>{euro(facts.fees.averagePaid)}</strong></div> : null}
      {dsu?.averageScholarship ? <div className="stat-strip-item"><small>Average DSU scholarship</small><strong>{euro(dsu.averageScholarship)}</strong></div> : null}
    </div>
    <section className="portal-card profile-tabs-card university-tabs">
      <Tabs label="University details" tabs={[
        { id: "programmes", label: "Programmes", count: programmes.length, content: <section className="profile-section">
        <ProgrammeExplorer programmes={programmes} universityType={university.type} universityName={university.name} initialProgrammeId={initialProgrammeId} applyBase={applyBase} />
      </section> },
        { id: "fees", label: "Fees", content: <section className="profile-section">
        <SectionHead title={facts.fees ? "What students paid, 2024/25" : "Fees"}><p>{university.type === "PUBLIC" ? "State universities charge by family income (ISEE), so the fee depends on the student. Students who cannot document family income pay the top fee, and many universities set a flat fee for non-EU applicants." : "Private universities set their own fees, sometimes with income-based reductions."} The exact ISEE bands are in the university&apos;s yearly fee regulations.</p><p>Source: <a href={USTAT_FEES} target="_blank" rel="noreferrer">MUR USTAT, Contribuzione e interventi atenei 2025</a> (academic year 2024/25).</p></SectionHead>
          {facts.fees ? <>
          <div className="profile-figures">
          {facts.fees.averagePaid ? <Figure value={euro(facts.fees.averagePaid)} label="average, fee-paying students" /> : null}
          {facts.fees.averageAllStudents ? <Figure value={euro(facts.fees.averageAllStudents)} label="average, all students" /> : null}
          {facts.fees.noTaxAreaStudents ? <Figure value={count(facts.fees.noTaxAreaStudents)} label="paid nothing (no-tax area)" /> : null}
          </div>
          {bandTotal > 0 && <div className="fee-bands" aria-label="Students by yearly fee paid"><span className="lab">Students by yearly fee</span>{(Object.keys(BAND_LABELS) as FeeBand[]).filter((band) => bands[band]).map((band) => {
          const share = ((bands[band] ?? 0) / bandTotal) * 100;
          return <div className="fee-band" key={band}><span>{BAND_LABELS[band]}</span><i><b style={{ width: `${Math.max(share, 1)}%` }} /></i><small>{share < 1 ? "<1" : Math.round(share)}%</small></div>;
          })}</div>}
          <p className="profile-note muted-line">{university.type === "PUBLIC" ? "Fees depend on family income (ISEE). Without income documents, students pay the top fee." : "Private universities set their own fees."}</p>
          </> : <p className="profile-empty">MUR has no fee data for this school.</p>}
      </section> },
        { id: "scholarships", label: "Scholarships", content: <section className="profile-section">
        <SectionHead title="Grants and support"><p>Source: <a href={USTAT_DSU} target="_blank" rel="noreferrer">MUR USTAT, DSU Regionale 2025</a> (scholarships for 2024/25, spending for 2024).</p></SectionHead>
        {dsu ? <>
          <div className="profile-agency"><span>Regional right-to-study: <strong>{dsu.agency}</strong></span><a href="https://www.universitaly.it/it/borse-studio/enti-diritto-studio" target="_blank" rel="noreferrer">Regional agencies <Icon name="external" size={12} /></a></div>
          <div className="profile-figures">
          {dsu.applications ? <Figure value={count(dsu.applications)} label="applications" /> : null}
          {dsu.awarded ? <Figure value={count(dsu.awarded)} label={dsu.awardedNonEu ? `awarded · ${count(dsu.awardedNonEu)} non-EU` : "awarded"} /> : null}
          {dsu.averageScholarship ? <Figure value={euro(dsu.averageScholarship)} label="average amount" /> : null}
          </div>
          </> : <p className="profile-empty">No regional DSU data for this school.</p>}
        {facts.universityAid?.scholarships ? <p className="profile-note"><strong>University awards:</strong> {count(facts.universityAid.scholarships)} scholarships paid from the university&apos;s own or MUR funds in 2024/25.</p> : null}
        <Guide items={SCHOLARSHIP_RULES} />
      </section> },
        { id: "admissions", label: "Admissions", content: <section className="profile-section">
        <SectionHead title="Entry requirements and deadlines"><p>Sources: Universitaly procedures for international students and the MUR admission decrees for 2026/27.</p></SectionHead>
        <div className="profile-callout"><Icon name="graduation" size={18} /><span>Each programme has its own admission route (entrance test, IMAT, semestre filtro). Open one in the Programmes tab to see it.</span></div>
        <Guide items={ENTRY_REQUIREMENTS} />
      </section> },
        { id: "housing", label: "Housing", content: <section className="profile-section">
        <SectionHead title="Student housing"><p>DSU beds go first to scholarship winners living away from home. Most international students rent privately, so start looking as soon as the visa is approved. MUR does not publish an official cost of living by city; the DSU scholarship for students away from home is the official benchmark for a year&apos;s costs.</p><p>Source: <a href={USTAT_DSU} target="_blank" rel="noreferrer">MUR USTAT, DSU Regionale 2025</a> and <a href="https://dati-ustat.mur.gov.it/dataset/2025-collegi-universitari" target="_blank" rel="noreferrer">Collegi Universitari 2025</a>, beds at 1 November 2025.</p></SectionHead>
        {housing.length ? <div className="programme-table-wrap"><table className="data-table housing-table"><thead><tr><th>Town</th><th className="num">DSU residence beds</th><th className="num">University college beds</th></tr></thead><tbody>{housing.map((item) => <tr key={item.city}><td>{item.city}</td><td className="num">{item.dsuBeds ? count(item.dsuBeds) : "–"}</td><td className="num">{item.collegeBeds ? count(item.collegeBeds) : "–"}</td></tr>)}</tbody></table></div> : <p className="profile-empty">No public student residences are recorded in this university&apos;s towns.</p>}
        {(dsu?.housingAssigned || facts.universityAid?.housingPlaces) ? <p className="profile-note">{dsu?.housingAssigned ? `${count(dsu.housingAssigned)} DSU beds went to this university's students in 2024/25. ` : ""}{facts.universityAid?.housingPlaces ? `The university also runs or contracts ${count(facts.universityAid.housingPlaces)} residence places of its own.` : ""}</p> : null}
      </section> },
      ]} />
    </section>
  </div>;
}
