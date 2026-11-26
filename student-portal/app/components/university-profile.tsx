import Link from "next/link";
import type { FeeBand, UniversityProfile } from "../../lib/university-profiles";
import { ENTRY_REQUIREMENTS, SCHOLARSHIP_RULES, type GuideItem } from "../../lib/admissions-guide";
import { UNIVERSITY_TYPE_LABELS } from "../../lib/study-catalog";
import { regions } from "./study-destinations";
import ProgrammeExplorer from "./programme-explorer";
import Icon from "./portal-icon";

const euro = (value: number) => `€${value.toLocaleString("en-GB")}`;
const count = (value: number) => value.toLocaleString("en-GB");
const BAND_LABELS: Record<FeeBand, string> = { none: "€0", upTo1000: "Up to €1,000", upTo2000: "€1,000–2,000", upTo3000: "€2,000–3,000", upTo5000: "€3,000–5,000", upTo10000: "€5,000–10,000", over10000: "Over €10,000" };
const USTAT_FEES = "https://dati-ustat.mur.gov.it/dataset/2025-contribuzione-e-interventi-atenei";
const USTAT_DSU = "https://dati-ustat.mur.gov.it/dataset/2025-diritto-allo-studio-universitario-dsu-regionale";

function Guide({ items }: { items: GuideItem[] }) {
  return <div className="profile-guide">{items.map((item) => <div key={item.title}><strong>{item.title}</strong><p>{item.detail}</p><a href={item.source.url} target="_blank" rel="noreferrer">{item.source.label} <Icon name="external" size={12} /></a></div>)}</div>;
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className="profile-stat"><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>;
}

export default function UniversityProfileView({ profile, backHref, applyHref, initialProgrammeId }: { profile: UniversityProfile; backHref: string; applyHref?: string; initialProgrammeId?: string }) {
  const { university, programmes, facts, housing } = profile;
  const region = regions.find((item) => item.murName === university.region);
  const english = programmes.filter((programme) => programme.language !== "IT").length;
  const byLevel = (level: string) => programmes.filter((programme) => programme.level === level).length;
  const bands = facts.fees?.studentsByBand ?? {};
  const bandTotal = Object.values(bands).reduce((sum, value) => sum + (value ?? 0), 0);
  const dsu = facts.dsu;

  return <div className="university-profile">
    <Link className="back-link" href={backHref}><Icon name="chevronLeft" size={16} />All study destinations</Link>
    <div className="profile-header">
      <div>
        <span className="eyebrow">{university.city} · {region?.name ?? university.region} · {UNIVERSITY_TYPE_LABELS[university.type]}</span>
        <h1>{university.name}</h1>
      </div>
      {applyHref ? <a className="primary-button" href={applyHref}><Icon name="plus" size={16} />Start an application</a> : null}
    </div>
    <div className="profile-stats profile-key-numbers">
      <Stat label="Degree programmes" value={count(programmes.length)} note={programmes.length ? `${byLevel("BACHELOR")} bachelor's · ${byLevel("MASTER")} master's · ${byLevel("SINGLE_CYCLE")} single-cycle` : undefined} />
      <Stat label="Taught in English" value={count(english)} note={programmes.length ? "fully or partly" : undefined} />
      {facts.fees?.averagePaid ? <Stat label="Average fee paid" value={euro(facts.fees.averagePaid)} note="per year, 2024/25" /> : null}
      {dsu?.averageScholarship ? <Stat label="Average DSU scholarship" value={euro(dsu.averageScholarship)} note={`${count(dsu.awarded ?? 0)} awarded in 2024/25`} /> : null}
    </div>
    <nav className="profile-section-bar" aria-label="Sections">
      {[["programmes", "Programmes"], ["fees", "Fees"], ["scholarships", "Scholarships"], ["admissions", "Admissions"], ["housing", "Housing"]].map(([id, label]) => <a href={`#${id}`} key={id}>{label}</a>)}
    </nav>

    <section className="portal-card profile-section" id="programmes">
      <div className="card-heading"><div><span className="eyebrow">2026/27 course offer</span><h2>Bachelor&apos;s and master&apos;s programmes</h2></div></div>
      <ProgrammeExplorer programmes={programmes} universityType={university.type} initialProgrammeId={initialProgrammeId} />
      <p className="destinations-source">Source: Universitaly course catalogue (MUR), 2026/27 offer. Campus towns: MUR USTAT course offer 2025/26.</p>
    </section>

    <div className="profile-columns">
      <section className="portal-card profile-section" id="fees">
        <div className="card-heading"><div><span className="eyebrow">Tuition and fees</span><h2>What students paid</h2></div></div>
        {facts.fees ? <>
          <div className="profile-stats compact">
            {facts.fees.averagePaid ? <Stat label="Average, fee-paying students" value={euro(facts.fees.averagePaid)} /> : null}
            {facts.fees.averageAllStudents ? <Stat label="Average, all students" value={euro(facts.fees.averageAllStudents)} note="including those who paid nothing" /> : null}
            {facts.fees.noTaxAreaStudents ? <Stat label="No-tax area" value={count(facts.fees.noTaxAreaStudents)} note="students paid no tuition (low ISEE)" /> : null}
          </div>
          {bandTotal > 0 && <div className="fee-bands" aria-label="Students by yearly fee paid">{(Object.keys(BAND_LABELS) as FeeBand[]).filter((band) => bands[band]).map((band) => {
            const share = ((bands[band] ?? 0) / bandTotal) * 100;
            return <div className="fee-band" key={band}><span>{BAND_LABELS[band]}</span><i><b style={{ width: `${Math.max(share, 1)}%` }} /></i><small>{share < 1 ? "<1" : Math.round(share)}%</small></div>;
          })}</div>}
          <p className="profile-note">{university.type === "PUBLIC" ? "State universities charge by family income (ISEE), so the fee depends on the student. Students who cannot document family income pay the top fee, and many universities set a flat fee for non-EU applicants." : "Private universities set their own fees, sometimes with income-based reductions."} The exact ISEE bands are in the university&apos;s yearly fee regulations.</p>
        </> : <p className="profile-empty">MUR has no fee data for this school.</p>}
        <p className="destinations-source">Source: <a href={USTAT_FEES} target="_blank" rel="noreferrer">MUR USTAT, Contribuzione e interventi atenei 2025</a> (academic year 2024/25).</p>
      </section>

      <section className="portal-card profile-section" id="scholarships">
        <div className="card-heading"><div><span className="eyebrow">Scholarships</span><h2>Grants and support</h2></div></div>
        {dsu ? <>
          <h3 className="profile-subhead">Regional right-to-study (DSU): {dsu.agency}</h3>
          <div className="profile-stats compact">
            {dsu.applications ? <Stat label="Applications" value={count(dsu.applications)} /> : null}
            {dsu.awarded ? <Stat label="Scholarships awarded" value={count(dsu.awarded)} note={dsu.awardedNonEu ? `${count(dsu.awardedNonEu)} to non-EU students` : undefined} /> : null}
            {dsu.averageScholarship ? <Stat label="Average amount" value={euro(dsu.averageScholarship)} note="per scholarship" /> : null}
          </div>
        </> : <p className="profile-empty">No regional DSU data for this school.</p>}
        {facts.universityAid?.scholarships ? <p className="profile-note"><strong>University awards:</strong> {count(facts.universityAid.scholarships)} scholarships paid from the university&apos;s own or MUR funds in 2024/25.</p> : null}
        <Guide items={SCHOLARSHIP_RULES} />
        <p className="destinations-source">Source: <a href={USTAT_DSU} target="_blank" rel="noreferrer">MUR USTAT, DSU Regionale 2025</a> (scholarships for 2024/25, spending for 2024).</p>
      </section>
    </div>

    <div className="profile-columns">
      <section className="portal-card profile-section" id="admissions">
        <div className="card-heading"><div><span className="eyebrow">Admissions</span><h2>Entry requirements and deadlines</h2></div></div>
        <Guide items={ENTRY_REQUIREMENTS} />
        <p className="profile-note">Open a programme above to see its admission route (semestre filtro, IMAT, national test or the university&apos;s own selection).</p>
      </section>

      <section className="portal-card profile-section" id="housing">
        <div className="card-heading"><div><span className="eyebrow">Living there</span><h2>Student housing</h2></div></div>
        {housing.length ? <table className="housing-table"><thead><tr><th>Town</th><th>DSU residence beds</th><th>University college beds</th></tr></thead><tbody>{housing.map((item) => <tr key={item.city}><td>{item.city}</td><td>{item.dsuBeds ? count(item.dsuBeds) : "–"}</td><td>{item.collegeBeds ? count(item.collegeBeds) : "–"}</td></tr>)}</tbody></table> : <p className="profile-empty">No public student residences are recorded in this university&apos;s towns.</p>}
        {(dsu?.housingAssigned || facts.universityAid?.housingPlaces) ? <p className="profile-note">{dsu?.housingAssigned ? `${count(dsu.housingAssigned)} DSU beds went to this university's students in 2024/25. ` : ""}{facts.universityAid?.housingPlaces ? `The university also runs or contracts ${count(facts.universityAid.housingPlaces)} residence places of its own.` : ""}</p> : null}
        <p className="profile-note">DSU beds go first to scholarship winners living away from home. Most international students rent privately, so start looking as soon as the visa is approved. MUR does not publish an official cost of living by city; the DSU scholarship for students away from home is the official benchmark for a year&apos;s costs.</p>
        <p className="destinations-source">Source: <a href={USTAT_DSU} target="_blank" rel="noreferrer">MUR USTAT, DSU Regionale 2025</a> and <a href="https://dati-ustat.mur.gov.it/dataset/2025-collegi-universitari" target="_blank" rel="noreferrer">Collegi Universitari 2025</a>, beds at 1 November 2025.</p>
      </section>
    </div>
  </div>;
}
