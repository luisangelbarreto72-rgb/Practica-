"use client";

import { useMemo, useState } from "react";
import {
  ExternalLink,
  FlaskConical,
  FolderOpen,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useData } from "@/components/data-provider";
import { EvaluationFormModal } from "@/components/evaluations/EvaluationFormModal";
import { GradeSimulatorPanel } from "@/components/simulator/GradeSimulatorDrawer";
import { AbsenceControl } from "@/components/subjects/AbsenceControl";
import { ConfirmDialog } from "@/components/ui-extra/ConfirmDialog";
import { calculateEvaluationPoints, type SubjectMetrics } from "@/lib/academic-math";
import type { Evaluation, Subject } from "@/types/database";

export type SubjectDrawerTab = "evaluaciones" | "simulador";

interface SubjectDetailDrawerProps {
  metrics: SubjectMetrics | null;
  initialTab?: SubjectDrawerTab;
  onClose: () => void;
  onEditSubject: (subject: Subject) => void;
}

function formatDate(iso: string | null): string {
  if (!iso) return "Sin fecha";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es", { day: "numeric", month: "short" });
}

function sortEvaluations(list: Evaluation[]): Evaluation[] {
  return [...list].sort((a, b) => {
    if (a.status !== b.status) return a.status === "pending" ? -1 : 1;
    return (a.due_date ?? "").localeCompare(b.due_date ?? "");
  });
}

function getSafeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function SubjectDetailDrawer({
  metrics,
  initialTab = "evaluaciones",
  onClose,
  onEditSubject,
}: SubjectDetailDrawerProps) {
  return (
    <Drawer
      open={metrics !== null}
      swipeDirection="right"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent className="data-[swipe-axis=x]:[--drawer-content-width:94vw] data-[swipe-axis=x]:sm:[--drawer-content-width:32rem] data-[swipe-axis=x]:md:[--drawer-content-width:36rem]">
        {metrics && (
          <SubjectDetailDrawerBody
            key={`${metrics.subject.id}-${initialTab}`}
            metrics={metrics}
            initialTab={initialTab}
            onClose={onClose}
            onEditSubject={onEditSubject}
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}

function SubjectDetailDrawerBody({
  metrics,
  initialTab,
  onClose,
  onEditSubject,
}: {
  metrics: SubjectMetrics;
  initialTab: SubjectDrawerTab;
  onClose: () => void;
  onEditSubject: (subject: Subject) => void;
}) {
  const {
    subjects,
    evaluations,
    addEvaluation,
    updateEvaluation,
    deleteEvaluation,
    updateSubjectAbsences,
  } = useData();

  const { subject } = metrics;
  const [activeTab, setActiveTab] = useState<SubjectDrawerTab>(initialTab);
  const [evalFormOpen, setEvalFormOpen] = useState(false);
  const [editingState, setEditingState] = useState<{
    id: string;
    focus: "title" | "grade";
  } | null>(null);
  const [deletingEval, setDeletingEval] = useState<Evaluation | null>(null);

  const subjectEvaluations = useMemo(
    () => sortEvaluations(evaluations.filter((e) => e.subject_id === subject.id)),
    [evaluations, subject.id]
  );
  const editingEval = editingState
    ? evaluations.find((e) => e.id === editingState.id) ?? null
    : null;
  const safeResourceUrl = getSafeExternalUrl(subject.resource_url);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <DrawerHeader className="border-b pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <DrawerTitle className="flex items-center gap-2 text-lg font-semibold">
              <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: subject.color_hex }} />
              <span className="truncate">{subject.name}</span>
            </DrawerTitle>
            <DrawerDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="inline-flex items-center gap-1">
                <User className="size-3.5 shrink-0" />
                {subject.professor ? subject.professor : "Sin profesor asignado"}
              </span>
            </DrawerDescription>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Editar ${subject.name}`}
              title="Editar materia"
              onClick={() => onEditSubject(subject)}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Cerrar panel"
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {safeResourceUrl ? (
            <a
              href={safeResourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center gap-1.5 rounded-lg border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <FolderOpen className="size-3.5 text-muted-foreground" />
              Carpeta de estudio
              <ExternalLink className="size-3 text-muted-foreground" />
            </a>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="text-muted-foreground"
              onClick={() => onEditSubject(subject)}
            >
              <FolderOpen className="size-3" /> Añadir carpeta de estudio
            </Button>
          )}
        </div>
      </DrawerHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {/* Resumen de nota */}
        <div className="overflow-hidden rounded-xl border border-zinc-200/90 bg-white shadow-xs dark:border-zinc-800/80 dark:bg-[#121215]">
          <div aria-hidden="true" className="h-1 w-full" style={{ backgroundColor: subject.color_hex }} />
          <div className="flex flex-col gap-2 p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <p
                className={
                  metrics.isPassing
                    ? "font-heading text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400"
                    : "font-heading text-2xl font-bold text-foreground tabular-nums"
                }
              >
                {metrics.earnedPoints}
                <span className="text-xs font-normal text-muted-foreground"> / 100</span>
              </p>
              <span className="text-xs text-muted-foreground tabular-nums">
                Evaluado: {metrics.evaluatedWeight}%
              </span>
            </div>
            <div
              className="relative py-1"
              role="progressbar"
              aria-label={`Progreso de ${subject.name}`}
              aria-valuenow={Math.min(100, Math.max(0, metrics.earnedPoints))}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800/90">
                <div
                  className="h-full rounded-full transition-[width] duration-500 ease-out"
                  style={{
                    width: `${Math.min(100, Math.max(0, metrics.earnedPoints))}%`,
                    backgroundColor: subject.color_hex,
                  }}
                />
              </div>
              <div
                className="absolute top-0.5 h-3 w-0.5 -translate-x-1/2 rounded-full bg-foreground/50"
                style={{ left: `${Math.min(100, Math.max(0, metrics.minPassingGrade))}%` }}
                title={`Nota mínima: ${metrics.minPassingGrade}`}
              />
            </div>
            <p
              className={
                metrics.isPassing
                  ? "text-xs font-medium text-emerald-600 dark:text-emerald-400"
                  : "text-xs text-muted-foreground"
              }
            >
              {metrics.isPassing
                ? "¡Ya alcanzaste la nota mínima!"
                : `Te faltan ${metrics.pointsNeededToPass} pts para aprobar (mín. ${metrics.minPassingGrade})`}
            </p>
          </div>
        </div>

        {/* Control de inasistencias */}
        <AbsenceControl
          subjectName={subject.name}
          absencesCount={subject.absences_count}
          maxAbsences={subject.max_absences}
          onChange={(next) => void updateSubjectAbsences(subject.id, next)}
          variant="full"
        />

        {/* Evaluaciones y Simulador */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as SubjectDrawerTab)}
          className="flex flex-col gap-3"
        >
          <TabsList className="w-full">
            <TabsTrigger value="evaluaciones" className="flex-1">
              <ListChecks className="size-3.5" /> Evaluaciones ({subjectEvaluations.length})
            </TabsTrigger>
            <TabsTrigger value="simulador" className="flex-1">
              <FlaskConical className="size-3.5" /> Simulador
            </TabsTrigger>
          </TabsList>

          <TabsContent value="evaluaciones" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Haz clic en una evaluación para ingresar o editar su nota, peso, título o fecha.
              </p>
              <Button type="button" size="xs" onClick={() => setEvalFormOpen(true)}>
                <Plus className="size-3" /> Agregar
              </Button>
            </div>

            {subjectEvaluations.length === 0 ? (
              <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                Aún no hay evaluaciones en esta materia.
              </div>
            ) : (
              <ul className="divide-y rounded-lg border bg-card">
                {subjectEvaluations.map((ev) => {
                  const graded = ev.status === "graded" && ev.earned_score !== null;
                  return (
                    <li
                      key={ev.id}
                      onClick={() => setEditingState({ id: ev.id, focus: "grade" })}
                      className="flex cursor-pointer items-center justify-between gap-2 p-3 transition-colors hover:bg-muted/40"
                    >
                      <button
                        type="button"
                        className="min-w-0 flex-1 cursor-pointer text-left outline-none focus-visible:underline"
                        aria-label={`${graded ? "Editar nota o datos de" : "Calificar o editar"} ${ev.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingState({ id: ev.id, focus: "grade" });
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{ev.title}</span>
                          {graded ? (
                            <Badge className="border-0 bg-emerald-500/15 text-[10px] text-emerald-600 dark:text-emerald-400">
                              Calificada
                            </Badge>
                          ) : (
                            <Badge className="border-0 bg-amber-500/15 text-[10px] text-amber-600 dark:text-amber-400">
                              Pendiente
                            </Badge>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                          <span>{formatDate(ev.due_date)}</span>
                          <span className="tabular-nums">Peso: {ev.weight_percentage}%</span>
                          {graded ? (
                            <span className="font-medium text-foreground tabular-nums">
                              {ev.earned_score}/{ev.max_score} (+
                              {calculateEvaluationPoints(ev.earned_score!, ev.max_score, ev.weight_percentage)} pts)
                            </span>
                          ) : (
                            <span>Sin calificar</span>
                          )}
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Editar ${ev.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingState({ id: ev.id, focus: "title" });
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Eliminar ${ev.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingEval(ev);
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="simulador">
            <GradeSimulatorPanel key={subject.id} metrics={metrics} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Modales de evaluaciones */}
      <EvaluationFormModal
        open={evalFormOpen}
        subjects={subjects}
        evaluations={evaluations}
        defaultSubjectId={subject.id}
        lockSubject
        onOpenChange={setEvalFormOpen}
        onSubmit={async (input) => {
          const ok = await addEvaluation(input);
          if (ok) {
            setEvalFormOpen(false);
            toast.success(
              input.earned_score !== null && input.earned_score !== undefined
                ? "Evaluación calificada agregada"
                : "Evaluación agregada"
            );
          }
        }}
      />

      <EvaluationFormModal
        open={editingEval !== null}
        subjects={subjects}
        evaluations={evaluations}
        evaluation={editingEval}
        defaultSubjectId={subject.id}
        lockSubject
        initialFocus={editingState?.focus ?? "grade"}
        onOpenChange={(open) => !open && setEditingState(null)}
        onSubmit={async (input) => {
          if (!editingEval) return;
          const hasScore = input.earned_score !== null && input.earned_score !== undefined;
          const ok = await updateEvaluation(editingEval.id, {
            title: input.title,
            due_date: input.due_date,
            weight_percentage: input.weight_percentage,
            status: hasScore ? "graded" : "pending",
            earned_score: hasScore ? input.earned_score : null,
            max_score: input.max_score ?? editingEval.max_score,
          });
          if (ok) {
            setEditingState(null);
            toast.success("Evaluación actualizada");
          }
        }}
      />

      <ConfirmDialog
        open={deletingEval !== null}
        title={`¿Eliminar ${deletingEval?.title ?? "la evaluación"}?`}
        description="Esta acción no se puede deshacer."
        onCancel={() => setDeletingEval(null)}
        onConfirm={async () => {
          if (!deletingEval) return;
          const ok = await deleteEvaluation(deletingEval.id);
          if (ok) toast.success("Evaluación eliminada");
          setDeletingEval(null);
        }}
      />
    </div>
  );
}
