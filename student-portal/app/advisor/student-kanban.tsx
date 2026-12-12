"use client";

import { useMemo, useState } from "react";
import { useToast } from "../components/toast-provider";
import { useConfirm } from "../components/confirm-provider";
import Icon from "../components/portal-icon";
import { useT } from "../components/i18n-provider";
import type { Translate } from "../../lib/i18n/translate";
import { localeDir } from "../../lib/i18n/config";

type PhaseStatus = "LOCKED" | "CURRENT" | "COMPLETED";

type BoardPhase = { id: string; applicationId: string; name: string; order: number; status: PhaseStatus; priceCents: number };
type BoardStudent = {
  applicationId: string;
  student: { id: string; name: string; email: string };
  application: { id: string; title: string; progress: number };
  phases: BoardPhase[];
  needsReview: boolean;
  documentsToReview?: number;
  documentsRequested?: number;
  payments?: Array<{ phaseId?: string | null; status: string }>;
};
type NotStartedStudent = { id: string; name: string; email: string };


function getCurrentPhase(phases: BoardPhase[]) {
  return phases.find((phase) => phase.status === "CURRENT") ?? phases.filter((phase) => phase.status !== "COMPLETED").sort((a, b) => a.order - b.order)[0] ?? phases.slice().sort((a, b) => b.order - a.order)[0];
}

function getInitials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function paymentChip(t: Translate, item: BoardStudent, phase?: BoardPhase) {
  if (!phase) return null;
  const payments = (item.payments ?? []).filter((payment) => payment.phaseId === phase.id);
  if (payments.some((payment) => payment.status === "PAID")) return <span className="chip chip-green">{t("Paid")}</span>;
  if (payments.some((payment) => payment.status === "PROCESSING")) return <span className="chip chip-blue">{t("Processing")}</span>;
  if (phase.priceCents <= 0) return <span className="chip chip-grey">{t("Not priced")}</span>;
  return <span className="chip chip-orange">{t("Not paid")}</span>;
}

export default function StudentKanban({ students, notStarted = [] }: { students: BoardStudent[]; notStarted?: NotStartedStudent[] }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const t = useT();
  const [items, setItems] = useState(students);
  const [draggingStudentId, setDraggingStudentId] = useState<string | null>(null);
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const columns = useMemo(() => {
    // Each student has their own phases, so a column is a step number. It shows the phase name
    // when every student at that step calls it the same; otherwise just "Phase N".
    const phaseNames = new Map<number, Set<string>>();
    items.forEach((item) => item.phases.forEach((phase) => phaseNames.set(phase.order, (phaseNames.get(phase.order) ?? new Set()).add(phase.name))));
    return [...phaseNames.entries()].sort(([left], [right]) => left - right).map(([order, names]) => ({ order, name: names.size === 1 ? [...names][0] : "" }));
  }, [items]);
  const [mobileTab, setMobileTab] = useState<number | "new">(columns[0]?.order ?? "new");
  const unassigned = items.filter((item) => !getCurrentPhase(item.phases));
  const notStartedCount = notStarted.length + unassigned.length;

  async function moveStudent(studentId: string, targetOrder: number) {
    if (busyStudentId) return;
    const student = items.find((item) => item.applicationId === studentId);
    const targetPhase = student?.phases.find((phase) => phase.order === targetOrder);
    if (!student || !targetPhase) return;
    const current = getCurrentPhase(student.phases);
    if (current?.order === targetOrder) return;
    const backwards = current ? targetOrder < current.order : false;
    const ok = await confirm({
      title: t("Move {name} to {phase}?", { name: student.student.name, phase: t.dynamic(targetPhase.name) }),
      message: backwards ? t("Phases after {phase} go back to locked. Payments already made are kept.", { phase: t.dynamic(targetPhase.name) }) : t("Phases before {phase} are marked completed.", { phase: t.dynamic(targetPhase.name) }),
      confirmLabel: t("Move student"), icon: "phases",
    });
    if (!ok) return;
    const previous = items;
    setItems(items.map((item) => item.applicationId !== studentId ? item : { ...item, phases: item.phases.map((phase) => ({ ...phase, status: phase.order < targetOrder ? "COMPLETED" as const : phase.order > targetOrder ? "LOCKED" as const : "CURRENT" as const })) }));
    setBusyStudentId(studentId);
    setMessage("");
    try {
      const response = await fetch(`/api/advisor/phases/${targetPhase.id}/move`, { method: "POST" });
      if (!response.ok) throw new Error("Phase move failed");
      showToast(t("{name} moved to {phase}.", { name: student.student.name, phase: t.dynamic(targetPhase.name) }));
    } catch {
      setItems(previous);
      showToast(t("Could not move {name}. Please try again.", { name: student.student.name }), "error");
    } finally {
      setBusyStudentId(null);
    }
  }

  function handleCardKeyDown(event: React.KeyboardEvent<HTMLElement>, item: BoardStudent) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const currentPhase = getCurrentPhase(item.phases);
    if (!currentPhase || busyStudentId) return;
    const currentIndex = columns.findIndex((column) => column.order === currentPhase.order);
    // On Arabic pages the columns run right to left, so the arrow keys swap meaning.
    const key = localeDir(t.locale) === "rtl" && event.key.startsWith("Arrow") ? (event.key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft") : event.key;
    const targetIndex = key === "ArrowLeft" ? currentIndex - 1 : key === "ArrowRight" ? currentIndex + 1 : key === "Home" ? 0 : columns.length - 1;
    const target = columns[targetIndex];
    if (!target || target.order === currentPhase.order) {
      setMessage(key === "ArrowLeft" || key === "Home" ? t("{name} is already at the first phase.", { name: item.student.name }) : t("{name} is already at the last phase.", { name: item.student.name }));
      return;
    }
    void moveStudent(item.applicationId, target.order);
  }

  function handleDrop(event: React.DragEvent<HTMLElement>, targetOrder: number) {
    event.preventDefault();
    const studentId = event.dataTransfer.getData("text/plain");
    setDraggingStudentId(null);
    if (studentId) void moveStudent(studentId, targetOrder);
  }

  function renderCard(item: BoardStudent) {
    const currentPhase = getCurrentPhase(item.phases);
    const progress = item.phases.length ? Math.round(item.phases.filter((phase) => phase.status === "COMPLETED").length / item.phases.length * 100) : item.application?.progress ?? 0;
    return <article key={item.applicationId} className={`kanban-student-card ${draggingStudentId === item.applicationId ? "dragging" : ""}`} draggable={Boolean(currentPhase) && !busyStudentId} tabIndex={currentPhase ? 0 : -1} aria-keyshortcuts="ArrowLeft ArrowRight Home End" aria-label={`${item.student.name}, ${item.application.title}, ${currentPhase ? t("{phase}. Use left and right arrow keys to move phases.", { phase: t.dynamic(currentPhase.name) }) : t("No active phase")}`} onKeyDown={(event) => handleCardKeyDown(event, item)} onDragStart={(event) => { event.dataTransfer.setData("text/plain", item.applicationId); event.dataTransfer.effectAllowed = "move"; setDraggingStudentId(item.applicationId); }} onDragEnd={() => setDraggingStudentId(null)}>
      <div className="kanban-student-heading"><span className="avatar small-avatar">{getInitials(item.student.name)}</span><div><a className="kanban-student-link" href={`/advisor/students/${encodeURIComponent(item.student.id)}`} draggable={false} title={t("Open profile")}><strong>{item.student.name}</strong></a><small>{item.application.title}</small></div></div>
      <div className="kanban-chips">
        {paymentChip(t, item, currentPhase)}
        {item.documentsToReview ? <span className="chip chip-blue">{t("To review: {count}", { count: item.documentsToReview })}</span> : item.documentsRequested ? <span className="chip chip-orange">{t("Requested: {count}", { count: item.documentsRequested })}</span> : null}
      </div>
      <div className="kanban-progress"><div className="progress-bar"><i style={{ width: `${progress}%` }} /></div><small>{t.number(progress / 100, { style: "percent" })}</small></div>
      {currentPhase && item.phases.length > 1 ? <label className="kanban-move-to"><span>{t("Move to")}</span><select value={currentPhase.order} disabled={Boolean(busyStudentId)} onChange={(event) => void moveStudent(item.applicationId, Number(event.target.value))}>{item.phases.slice().sort((a, b) => a.order - b.order).map((phase) => <option value={phase.order} key={phase.id}>{phase.order}. {t.dynamic(phase.name)}</option>)}</select></label> : null}
    </article>;
  }

  return <div className="student-kanban-wrap">
    <div className="kanban-mobile-tabs portal-tabs" role="tablist" aria-label={t("Phases")}>
      <button type="button" role="tab" aria-selected={mobileTab === "new"} onClick={() => setMobileTab("new")}>{t("Not started")}<span className="count">{notStartedCount}</span></button>
      {columns.map((column) => <button type="button" role="tab" aria-selected={mobileTab === column.order} key={column.order} onClick={() => setMobileTab(column.order)}>{column.name ? t.dynamic(column.name) : t("Phase {order}", { order: column.order })}<span className="count">{items.filter((item) => getCurrentPhase(item.phases)?.order === column.order).length}</span></button>)}
    </div>
    <div className="student-kanban-board" style={{ ["--kanban-columns" as string]: columns.length + 1 }}>
      <section className={`kanban-column kanban-not-started ${mobileTab === "new" ? "is-mobile-active" : ""}`} aria-label={t("Not started")}>
        <header><div><h2>{t("Not started")}</h2><small>{t("No application yet")}</small></div><b>{notStartedCount}</b></header>
        <div className="kanban-column-cards">
          {notStarted.map((student) => <article className="kanban-student-card is-static" key={student.id}><div className="kanban-student-heading"><span className="avatar small-avatar">{getInitials(student.name)}</span><div><a className="kanban-student-link" href={`/advisor/students/${encodeURIComponent(student.id)}`} title={t("Open profile")}><strong>{student.name}</strong></a><small>{student.email}</small></div></div><span className="chip chip-grey">{t("Waiting for an application")}</span></article>)}
          {unassigned.map(renderCard)}
          {!notStartedCount ? <p className="kanban-empty">{t("Everyone has started")}</p> : null}
        </div>
      </section>
      {columns.map((column) => {
        const cards = items.filter((item) => getCurrentPhase(item.phases)?.order === column.order);
        return <section className={`kanban-column ${mobileTab === column.order ? "is-mobile-active" : ""}`} key={column.order} onDragOver={(event) => event.preventDefault()} onDrop={(event) => handleDrop(event, column.order)} aria-label={column.name ? t("Phase {order}: {name}", { order: column.order, name: t.dynamic(column.name) }) : t("Phase {order}", { order: column.order })}>
          <header><div><h2>{column.name ? t.dynamic(column.name) : t("Phase {order}", { order: column.order })}</h2>{column.name ? <small>{t("Phase {order}", { order: column.order })}</small> : <small>{t("Names differ per student")}</small>}</div><b>{cards.length}</b></header>
          <div className="kanban-column-cards">{cards.length ? cards.map(renderCard) : <p className="kanban-empty"><Icon name="drag" size={16} />{t("Drop students here")}</p>}</div>
        </section>;
      })}
    </div>
    {message ? <p className="kanban-feedback" role="status">{message}</p> : null}
  </div>;
}
