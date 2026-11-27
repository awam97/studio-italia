"use client";

import { useRouter } from "next/navigation";
import { useT } from "../../components/i18n-provider";

type PickerApplication = { id: string; title: string; studentName: string; initials: string; processing: boolean };

const hrefFor = (id: string) => `/advisor/payments?applicationId=${encodeURIComponent(id)}`;

export default function StudentPicker({ applications, selectedId }: { applications: PickerApplication[]; selectedId: string }) {
  const router = useRouter();
  const t = useT();
  return <section className="portal-card payment-student-picker" aria-label={t("Choose a student")}>
    <h2 className="hide-mobile">{t("Choose a student")}</h2>
    <ul className="payment-student-list hide-mobile">
      {applications.map((application) => <li key={application.id}><a className={application.id === selectedId ? "active" : ""} aria-current={application.id === selectedId ? "true" : undefined} href={hrefFor(application.id)}>
        <span className="avatar small-avatar">{application.initials}</span>
        <span><strong>{application.studentName}</strong><small>{application.title}</small></span>
        {application.processing ? <i className="unread-dot" aria-label={t("Payment processing")} /> : null}
      </a></li>)}
    </ul>
    <label className="show-mobile payment-student-select"><span className="sr-only">{t("Student")}</span>
      <select value={selectedId} onChange={(event) => router.push(hrefFor(event.target.value))}>
        {applications.map((application) => <option value={application.id} key={application.id}>{application.studentName} · {application.title}</option>)}
      </select>
    </label>
  </section>;
}
