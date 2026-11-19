"use client";

import { useMemo, useState } from "react";

type PhaseStatus = "LOCKED" | "CURRENT" | "COMPLETED";

type BoardPhase = {
  id: string;
  applicationId: string;
  name: string;
  order: number;
  status: PhaseStatus;
  priceCents: number;
};

type BoardStudent = {
  student: { id: string; name: string; email: string };
  application?: { id: string; progress: number };
  phases: BoardPhase[];
  needsReview: boolean;
};

function getCurrentPhase(phases: BoardPhase[]) {
  return phases.find((phase) => phase.status === "CURRENT") ?? phases.filter((phase) => phase.status !== "COMPLETED").sort((a, b) => a.order - b.order)[0] ?? phases.slice().sort((a, b) => b.order - a.order)[0];
}

function getInitials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

export default function StudentKanban({ students }: { students: BoardStudent[] }) {
  const [items, setItems] = useState(students);
  const [draggingStudentId, setDraggingStudentId] = useState<string | null>(null);
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const columns = useMemo(() => {
    const phaseNames = new Map<number, string>();
    items.forEach((item) => item.phases.forEach((phase) => phaseNames.set(phase.order, phase.name)));
    return [...phaseNames.entries()].sort(([left], [right]) => left - right).map(([order, name]) => ({ order, name }));
  }, [items]);
  const unassigned = items.filter((item) => !getCurrentPhase(item.phases));

  async function moveStudent(studentId: string, targetOrder: number) {
    if (busyStudentId) return;
    const student = items.find((item) => item.student.id === studentId);
    const targetPhase = student?.phases.find((phase) => phase.order === targetOrder);
    if (!student || !targetPhase) return;
    const previous = items;
    const updated = items.map((item) => {
      if (item.student.id !== studentId) return item;
      return { ...item, phases: item.phases.map((phase) => ({ ...phase, status: phase.order < targetOrder ? "COMPLETED" as const : phase.order > targetOrder ? "LOCKED" as const : "CURRENT" as const })) };
    });
    setItems(updated);
    setBusyStudentId(studentId);
    setMessage("");
    try {
      const response = await fetch(`/api/advisor/phases/${targetPhase.id}/move`, { method: "POST" });
      if (!response.ok) throw new Error("Phase move failed");
      setMessage(`${student.student.name} moved to Phase ${targetOrder}.`);
    } catch {
      setItems(previous);
      setMessage(`Could not move ${student.student.name}. Please try again.`);
    } finally {
      setBusyStudentId(null);
    }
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
    return <article key={item.student.id} className={`kanban-student-card ${draggingStudentId === item.student.id ? "dragging" : ""}`} draggable={Boolean(currentPhase) && !busyStudentId} aria-label={`${item.student.name}, ${currentPhase ? `Phase ${currentPhase.order}` : "No active phase"}`} onDragStart={(event) => { event.dataTransfer.setData("text/plain", item.student.id); event.dataTransfer.effectAllowed = "move"; setDraggingStudentId(item.student.id); }} onDragEnd={() => setDraggingStudentId(null)}>
      <div className="kanban-student-heading"><span className="avatar small-avatar">{getInitials(item.student.name)}</span><div><strong>{item.student.name}</strong><small>{item.student.email}</small></div></div>
      <div className="kanban-student-meta"><span>{progress}% complete</span><span className={`status-pill ${item.needsReview ? "attention" : ""}`}>{item.needsReview ? "Needs review" : "In progress"}</span></div>
      {currentPhase ? <><small className="kanban-drag-hint">Drag to another phase</small><label className="kanban-move-label">Move to<select className="kanban-move-select" value={currentPhase.order} disabled={busyStudentId === item.student.id} onChange={(event) => void moveStudent(item.student.id, Number(event.target.value))} aria-label={`Move ${item.student.name} to a phase`}>{columns.map((column) => <option key={column.order} value={column.order}>Phase {column.order} · {column.name}</option>)}</select></label></> : <span className="kanban-unassigned-label">No application phase assigned</span>}
    </article>;
  }

  return <div className="student-kanban-wrap"><div className="kanban-toolbar"><div><span className="phase-eyebrow">DRAG AND DROP WORKFLOW</span><p>Move a student card to activate another phase. Earlier phases are completed automatically.</p></div><span className="status-pill">{items.length} student{items.length === 1 ? "" : "s"}</span></div><div className="student-kanban-board">{columns.map((column) => { const cards = items.filter((item) => getCurrentPhase(item.phases)?.order === column.order); return <section className="kanban-column" key={column.order} onDragOver={(event) => event.preventDefault()} onDrop={(event) => handleDrop(event, column.order)} aria-label={`Phase ${column.order}: ${column.name}`}><header><div><span>PHASE {column.order}</span><h2>{column.name}</h2></div><b>{cards.length}</b></header><div className="kanban-column-cards">{cards.length ? cards.map(renderCard) : <p className="kanban-empty">Drop students here</p>}</div></section>; })}{unassigned.length ? <section className="kanban-column kanban-unassigned" aria-label="Students without an active phase"><header><div><span>UNASSIGNED</span><h2>Needs setup</h2></div><b>{unassigned.length}</b></header><div className="kanban-column-cards">{unassigned.map(renderCard)}</div></section> : null}</div>{message ? <p className="kanban-feedback" role="status">{message}</p> : null}</div>;
}
