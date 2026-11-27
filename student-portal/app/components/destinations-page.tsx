import Link from "next/link";
import InteractiveStudyDestinations from "./interactive-study-destinations";
import ProgrammeFinder from "./programme-finder";
import Icon from "./portal-icon";
import { regions } from "./study-destinations";
import { ITALIAN_UNIVERSITIES } from "../../lib/italian-universities";
import { getTranslator } from "../../lib/i18n/server";
import { findProgrammes, getProgrammeSummaries, PROGRAMME_TOTAL, type ProgrammeFilters } from "../../lib/university-profiles";

export type DestinationsSearchParams = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

/** Study destinations for students and advisors: universities (map + list) or the programme finder. */
export default async function DestinationsPage({ advisor = false, searchParams }: { advisor?: boolean; searchParams: DestinationsSearchParams }) {
  const t = await getTranslator();
  const base = `/${advisor ? "advisor" : "student"}/destinations`;
  const view = one(searchParams.view) === "programmes" ? "programmes" : "universities";
  const filters: ProgrammeFilters = {
    q: one(searchParams.q)?.slice(0, 80),
    level: one(searchParams.level),
    language: one(searchParams.language),
    access: one(searchParams.access),
    region: one(searchParams.region),
    type: one(searchParams.type),
  };
  const page = Number.parseInt(one(searchParams.page) ?? "1", 10) || 1;
  const initialRegion = regions.find((region) => region.id === one(searchParams.region))?.id;

  return <>
    <div className="portal-heading destinations-heading">
      <h1>{t("Study destinations")} <span className="heading-count">{ITALIAN_UNIVERSITIES.length}</span></h1>
      <nav className="segmented destinations-switch" aria-label={t("Browse by")}>
        <Link href={base} className={view === "universities" ? "active" : ""} aria-current={view === "universities" ? "page" : undefined}><Icon name="destinations" size={16} />{t("Universities")} <small>{ITALIAN_UNIVERSITIES.length}</small></Link>
        <Link href={`${base}?view=programmes`} className={view === "programmes" ? "active" : ""} aria-current={view === "programmes" ? "page" : undefined}><Icon name="graduation" size={16} />{t("Programmes")} <small>{t.number(PROGRAMME_TOTAL)}</small></Link>
      </nav>
    </div>
    {view === "programmes"
      ? <ProgrammeFinder base={base} filters={filters} result={findProgrammes(filters, page)} regionOptions={regions.map((region) => ({ value: region.murName, label: t.dynamic(region.name) }))} />
      : <InteractiveStudyDestinations advisor={advisor} summaries={getProgrammeSummaries()} initialRegion={initialRegion} />}
  </>;
}
