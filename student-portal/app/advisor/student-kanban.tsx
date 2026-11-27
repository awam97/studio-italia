"use client";

import { useMemo, useState } from "react";
import { useToast } from "../components/toast-provider";
import { useConfirm } from "../components/confirm-provider";
import Icon from "../components/portal-icon";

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

const euro = (cents: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);

function getCurrentPhase(phases: BoardPhase[]) {
  return phases.find((phase) => phase.status === "CURRENT") ?? phases.filter((phase) => phase.status !== "COMPLETED").sort((a, b) => a.order - b.order)[0] ?? phases.slice().sort((a, b) => b.order - a.order)[0];
}

function getInitials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function paymentChip(item: BoardStudent, phase?: BoardPhase) {
  if (!phase) return null;
  const payments = (item.payments ?? []).filter((payment) => payment.phaseId === phase.id);
  if (payments.some((payment) => payment.status === "PAID")) return <span className="chip chip-green">Paid</span>;
  if (payments.some((payment) => payment.status === "PROCESSING")) return <span className="chip chip-blue">Processing</span>;
  if (phase.priceCents <= 0) return <span className="chip chip-grey">Not priced</span>;
  return <span className="chip chip-orange">Not paid</span>;
}

export default function StudentKanban({ students, notStarted = [], prices = {} }: { students: BoardStudent[]; notStarted?: NotStartedStudent[]; prices?: Record<number, number> }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState(students);
  const [draggingStudentId, setDraggingStudentId] = useState<string | null>(null);
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const columns = useMemo(() => {
    const phaseNames = new Map<number, string>();
    items.forEach((item) => item.phases.forEach((phase) => phaseNames.set(phase.order, phase.name)));
    return [...phaseNames.entries()].sort(([left], [right]) => left - right).map(([order, name]) => ({ order, name }));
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
      title: `Move ${student.student.name} to ${targetPhase.name}?`,
      message: backwards ? `Phases after ${targetPhase.name} go back to locked. Payments already made are kept.` : `Phases before ${targetPhase.name} are marked completed.`,
      confirmLabel: "Move student", icon: "phases",
    });
    if (!ok) return;
    const previous = items;
    setItems(items.map((item) => item.applicationId !== studentId ? item : { ...item, phases: item.phases.map((phase) => ({ ...phase, status: phase.order < targetOrder ? "COMPLETED" as const : phase.order > targetOrder ? "LOCKED" as const : "CURRENT" as const })) }));
    setBusyStudentId(studentId);
    setMessage("");
    try {
      const response = await fetch(`/api/advisor/phases/${targetPhase.id}/move`, { method: "POST" });
      if (!response.ok) throw new Error("Phase move failed");
      showToast(`${student.student.name} moved to ${targetPhase.name}.`);
    } catch {
      setItems(previous);
      showToast(`Could not move ${student.student.name}. Please try again.`, "error");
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
    const targetIndex = event.key === "ArrowLeft" ? currentIndex - 1 : event.key === "ArrowRight" ? currentIndex + 1 : event.key === "Home" ? 0 : columns.length - 1;
    const target = columns[targetIndex];
    if (!target || target.order === currentPhase.order) {
      setMessage(`${item.student.name} is already at the ${event.key === "ArrowLeft" || event.key === "Home" ? "first" : "last"} phase.`);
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
    return <article key={item.applicationId} className={`kanban-student-card ${draggingStudentId === item.applicationId ? "dragging" : ""}`} draggable={Boolean(currentPhase) && !busyStudentId} tabIndex={currentPhase ? 0 : -1} aria-keyshortcuts="ArrowLeft ArrowRight Home End" aria-label={`${item.student.name}, ${item.application.title}, ${currentPhase ? `${currentPhase.name}. Use left and right arrow keys to move phases.` : "No active phase"}`} onKeyDown={(event) => handleCardKeyDown(event, item)} onDragStart={(event) => { event.dataTransfer.setData("text/plain", item.applicationId); event.dataTransfer.effectAllowed = "move"; setDraggingStudentId(item.applicationId); }} onDragEnd={() => setDraggingStudentId(null)}>
      <div className="kanban-student-heading"><span className="avatar small-avatar">{getInitials(item.student.name)}</span><div><strong>{item.student.name}</strong><small>{item.application.title}</small></div></div>
      <div className="kanban-chips">
        {paymentChip(item, currentPhase)}
        {item.documentsToReview ? <span className="chip chip-blue">{item.documentsToReview} to review</span> : item.documentsRequested ? <span className="chip chip-orange">{item.documentsRequested} doc{item.documentsRequested === 1 ? "" : "s"} requested</span> : null}
      </div>
      <div className="kanban-progress"><div className="progress-bar"><i style={{ width: `${progress}%` }} /></div><small>{progress}%</small></div>
      {currentPhase && columns.length > 1 ? <label className="kanban-move-to"><span>Move to</span><select value={currentPhase.order} disabled={Boolean(busyStudentId)} onChange={(event) => void moveStudent(item.applicationId, Number(event.target.value))}>{columns.map((column) => <option value={column.order} key={column.order}>{column.name}</option>)}</select></label> : null}
    </article>;
  }

  return <div className="student-kanban-wrap">
    <div className="kanban-mobile-tabs portal-tabs" role="tablist" aria-label="Phases">
      <button type="button" role="tab" aria-selected={mobileTab === "new"} onClick={() => setMobileTab("new")}>Not started<span className="count">{notStartedCount}</span></button>
      {columns.map((column) => <button type="button" role="tab" aria-selected={mobileTab === column.order} key={column.order} onClick={() => setMobileTab(column.order)}>{column.name}<span className="count">{items.filter((item) => getCurrentPhase(item.phases)?.order === column.order).length}</span></button>)}
    </div>
    <div className="student-kanban-board" style={{ ["--kanban-columns" as string]: columns.length + 1 }}>
      <section className={`kanban-column kanban-not-started ${mobileTab === "new" ? "is-mobile-active" : ""}`} aria-label="Not started">
        <header><div><h2>Not started</h2><small>No application yet</small></div><b>{notStartedCount}</b></header>
        <div className="kanban-column-cards">
          {notStarted.map((student) => <article className="kanban-student-card is-static" key={student.id}><div className="kanban-student-heading"><span className="avatar small-avatar">{getInitials(student.name)}</span><div><strong>{student.name}</strong><small>{student.email}</small></div></div><span className="chip chip-grey">Waiting for an application</span></article>)}
          {unassigned.map(renderCard)}
          {!notStartedCount ? <p className="kanban-empty">Everyone has started</p> : null}
        </div>
      </section>
      {columns.map((column) => {
        const cards = items.filter((item) => getCurrentPhase(item.phases)?.order === column.order);
        const price = prices[column.order];
        return <section className={`kanban-column ${mobileTab === column.order ? "is-mobile-active" : ""}`} key={column.order} onDragOver={(event) => event.preventDefault()} onDrop={(event) => handleDrop(event, column.order)} aria-label={`Phase ${column.order}: ${column.name}`}>
          <header><div><h2>{column.name}</h2><small>Phase {column.order} · {price ? euro(price) : "Not priced"}</small></div><b>{cards.length}</b></header>
          <div className="kanban-column-cards">{cards.length ? cards.map(renderCard) : <p className="kanban-empty"><Icon name="drag" size={16} />Drop students here</p>}</div>
        </section>;
      })}
    </div>
    {message ? <p className="kanban-feedback" role="status">{message}</p> : null}
  </div>;
}
