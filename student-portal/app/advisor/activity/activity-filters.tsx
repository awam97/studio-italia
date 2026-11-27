"use client";

import { useRouter } from "next/navigation";
import { useT } from "../../components/i18n-provider";

export default function ActivityFilters({ students, student, type, types }: { students: { id: string; name: string }[]; student: string; type: string; types: { value: string; label: string }[] }) {
  const router = useRouter();
  const t = useT();
  const go = (next: { student?: string; type?: string }) => {
    const params = new URLSearchParams();
    const nextStudent = next.student ?? student;
    const nextType = next.type ?? type;
    if (nextStudent) params.set("student", nextStudent);
    if (nextType) params.set("type", nextType);
    router.push(`/advisor/activity${params.size ? `?${params}` : ""}`);
  };
  return <div className="activity-filters">
    <label><span className="sr-only">{t("Student")}</span><select value={student} onChange={(event) => go({ student: event.target.value })}><option value="">{t("All students")}</option>{students.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    <label><span className="sr-only">{t("Type")}</span><select value={type} onChange={(event) => go({ type: event.target.value })}><option value="">{t("All types")}</option>{types.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label>
  </div>;
}
