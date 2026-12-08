"use client";

import ApplicationDetailsCard from "../../components/application-details-card";

type ApplicationDetails = { id: string; status: string; country?: string; university?: string; programme?: string; applicationDate?: string; studyType?: string };

/** Study destination card; "Edit details" opens a dialog over the page (a full-screen sheet on phones). */
export default function EditableApplicationDetails({ application, compact = false }: { application: ApplicationDetails; compact?: boolean }) {
  const locked = application.status === "COMPLETED";
  return <ApplicationDetailsCard application={application} compact={compact} action={locked ? null : null} />;
}
