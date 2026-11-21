"use client";

import { useState } from "react";
import ApplicationDetailsCard from "../../components/application-details-card";
import ApplicationForm from "./application-form";

type ApplicationDetails = { id: string; status: string; country?: string; university?: string; applicationDate?: string; studyType?: string };

export default function EditableApplicationDetails({ application }: { application: ApplicationDetails }) {
  const [editing, setEditing] = useState(false);
  const locked = application.status === "COMPLETED";
  if (!editing) return <ApplicationDetailsCard application={application} action={locked ? null : <button className="secondary-button" type="button" onClick={() => setEditing(true)}>Edit details</button>} />;
  return <article className="portal-card application-details-card"><div className="card-heading"><div><span className="phase-eyebrow">APPLICATION DETAILS</span><h2>Edit study destination</h2></div></div><ApplicationForm application={application} onCancel={() => setEditing(false)} /></article>;
}
