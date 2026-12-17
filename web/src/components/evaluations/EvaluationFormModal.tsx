"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { calculateEvaluationPoints, round2 } from "@/lib/academic-math";
import type { NewEvaluationData } from "@/lib/data/types";
import type { Evaluation, Subject } from "@/types/database";

export type NewEvaluationInput = NewEvaluationData;

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

interface EvaluationFormModalProps {
  open: boolean;
  subjects: Subject[];
  /** Evaluaciones existentes: se usan para avisar si el peso total supera 100%. */
  evaluations: Evaluation[];
  /** Si se pasa, el formulario edita esa evaluación (título, fecha, peso y nota). */
  evaluation?: Evaluation | null;
  /** Materia preseleccionada (y bloqueada si `lockSubject`). */
  defaultSubjectId?: string;
  lockSubject?: boolean;
  /** Escala máxima por defecto cuando se crea una nueva evaluación (100 por defecto). */
  defaultMaxScore?: number;
  /** Campo que recibe el foco inicial al abrir el modal. */
  initialFocus?: "title" | "grade";
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: NewEvaluationInput) => void | Promise<void>;
}

export function EvaluationFormModal({ open, onOpenChange, ...rest }: EvaluationFormModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {/* Se monta solo al abrir y reinicia si cambia la evaluación seleccionada */}
        {open && (
          <Form
            key={rest.evaluation?.id ?? "new"}
            onCancel={() => onOpenChange(false)}
            {...rest}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}

function Form({
  subjects,
  evaluations,
  evaluation,
  defaultSubjectId,
  lockSubject,
  defaultMaxScore = 100,
  initialFocus = "title",
  onCancel,
  onSubmit,
}: Omit<EvaluationFormModalProps, "open" | "onOpenChange"> & { onCancel: () => void }) {
  const editing = Boolean(evaluation);
  const maxScore =
    evaluation?.max_score && evaluation.max_score > 0 ? evaluation.max_score : defaultMaxScore;
  const initialEarned =
    evaluation?.status === "graded" && evaluation.earned_score !== null
      ? String(evaluation.earned_score)
      : "";

  const [subjectId, setSubjectId] = useState(
    evaluation?.subject_id ?? defaultSubjectId ?? subjects[0]?.id ?? ""
  );
  const [title, setTitle] = useState(evaluation?.title ?? "");
  const [dueDate, setDueDate] = useState(evaluation?.due_date ?? "");
  const [weight, setWeight] = useState(evaluation ? String(evaluation.weight_percentage) : "");
  const [earnedScore, setEarnedScore] = useState(initialEarned);
  const [scoreBadInput, setScoreBadInput] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const trimmedScore = earnedScore.trim();
  const hasEarnedScore = trimmedScore !== "";
  const parsedScore = hasEarnedScore ? Number(trimmedScore) : null;

  // Una evaluación ya calificada puede no tener fecha; las pendientes sí la necesitan para el calendario.
  const dateRequired = !hasEarnedScore && !scoreBadInput;

  const w = parseFloat(weight);
  const errors = {
    title: title.trim() ? undefined : "Escribe un título para la evaluación.",
    dueDate: !dateRequired || dueDate ? undefined : "Elige una fecha.",
    weight:
      weight.trim() === ""
        ? "Indica el peso sobre la nota final."
        : !(w > 0 && w <= 100)
          ? "El peso debe estar entre 1 y 100."
          : undefined,
    earnedScore: scoreBadInput
      ? "Ingresa una nota numérica válida."
      : !hasEarnedScore
        ? undefined
        : parsedScore === null || !Number.isFinite(parsedScore)
          ? "Ingresa una nota numérica válida."
          : parsedScore < 0
            ? "La nota no puede ser negativa."
            : parsedScore > maxScore
              ? `La nota debe estar entre 0 y ${maxScore}.`
              : undefined,
  };
  const hasErrors = Boolean(
    errors.title || errors.dueDate || errors.weight || errors.earnedScore
  );
  const show = (field: keyof typeof errors) => (submitted ? errors[field] : undefined);

  // Peso ya usado por las demás evaluaciones de la materia (sin contar la que se edita)
  const currentWeight = evaluations
    .filter((e) => e.subject_id === subjectId && e.id !== evaluation?.id)
    .reduce((sum, e) => sum + e.weight_percentage, 0);
  const overweight = w > 0 && currentWeight + w > 100;

  const previewPoints =
    hasEarnedScore && !errors.earnedScore && !errors.weight && parsedScore !== null
      ? calculateEvaluationPoints(parsedScore, maxScore, w)
      : null;

  function invalidClass(field: keyof typeof errors) {
    return show(field) ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/30" : "";
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setSubmitted(true);
        if (hasErrors || !subjectId) return;
        setSaving(true);
        try {
          await onSubmit({
            subject_id: subjectId,
            title: title.trim(),
            due_date: dueDate || null,
            weight_percentage: round2(w),
            earned_score:
              hasEarnedScore && parsedScore !== null ? round2(parsedScore) : null,
            max_score: maxScore,
          });
        } finally {
          setSaving(false);
        }
      }}
    >
      <DialogHeader>
        <DialogTitle>{editing ? "Editar evaluación" : "Agregar nueva evaluación"}</DialogTitle>
        <DialogDescription>
          {editing
            ? "Modifica la nota, el peso, el título o la fecha de esta evaluación."
            : "Registra una evaluación pendiente para tu calendario o ingresa su nota si ya fue calificada."}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="eval-subject">Materia</Label>
        <select
          id="eval-subject"
          className={selectClass}
          value={subjectId}
          disabled={lockSubject || editing}
          onChange={(e) => setSubjectId(e.target.value)}
        >
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="eval-title">Título</Label>
        <Input
          id="eval-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ej: Parcial II"
          aria-invalid={Boolean(show("title"))}
          aria-describedby="eval-title-error"
          className={invalidClass("title")}
          autoFocus={initialFocus === "title"}
        />
        <FieldError id="eval-title-error" message={show("title")} />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="eval-date">{dateRequired ? "Fecha" : "Fecha (opcional)"}</Label>
        <Input
          id="eval-date"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-invalid={Boolean(show("dueDate"))}
          aria-describedby="eval-date-error"
          className={invalidClass("dueDate")}
        />
        <FieldError id="eval-date-error" message={show("dueDate")} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="eval-weight">Peso (%)</Label>
          <Input
            id="eval-weight"
            type="number"
            inputMode="decimal"
            min={1}
            max={100}
            step="any"
            placeholder="Ej: 25"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            aria-invalid={Boolean(show("weight"))}
            aria-describedby="eval-weight-error"
            className={invalidClass("weight")}
          />
          <FieldError id="eval-weight-error" message={show("weight")} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="eval-score">
            {maxScore !== 100
              ? `Nota obtenida (0–${maxScore}, opcional)`
              : "Nota obtenida (opcional)"}
          </Label>
          <Input
            id="eval-score"
            type="number"
            inputMode="decimal"
            min={0}
            max={maxScore}
            step="any"
            placeholder="Sin calificar aún"
            value={earnedScore}
            onChange={(e) => {
              setEarnedScore(e.target.value);
              setScoreBadInput(e.target.validity.badInput);
            }}
            aria-invalid={Boolean(show("earnedScore"))}
            aria-describedby="eval-score-error"
            className={invalidClass("earnedScore")}
            autoFocus={initialFocus === "grade"}
          />
          <FieldError id="eval-score-error" message={show("earnedScore")} />
        </div>
      </div>

      {previewPoints !== null && (
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          Se guardará como <span className="font-medium text-foreground">calificada</span> y aportará{" "}
          <span className="font-semibold text-foreground tabular-nums">{previewPoints}</span> de{" "}
          <span className="tabular-nums">{round2(w)}</span> pts a la materia.
        </p>
      )}

      {editing && evaluation?.status === "graded" && !hasEarnedScore && !scoreBadInput && (
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          Al dejar la nota vacía, volverá a guardarse como{" "}
          <span className="font-medium text-foreground">pendiente</span>.
        </p>
      )}

      {overweight && (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          Ojo: las demás evaluaciones de esta materia ya suman {currentWeight}%; con esta pasaría de 100%.
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Guardando…" : "Guardar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
