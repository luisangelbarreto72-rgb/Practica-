"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, FolderOpen, Pencil, Plus, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useData } from "@/components/data-provider";
import { EvaluationFormModal } from "@/components/evaluations/EvaluationFormModal";
import { calculateEvaluationPoints, calculateSubjectMetrics } from "@/lib/academic-math";
import { AbsenceControl } from "@/components/subjects/AbsenceControl";
import { SubjectFormModal } from "@/components/subjects/SubjectFormModal";
import { ConfirmDialog } from "@/components/ui-extra/ConfirmDialog";
import type { Evaluation } from "@/types/database";

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
}

function sortEvaluations(list: Evaluation[]): Evaluation[] {
  // Pendientes primero (la más próxima arriba), luego las calificadas.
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

export function SubjectDetailClient({ subjectId }: { subjectId: string }) {
  const {
    subjects, evaluations, minPassingGrade, loading,
    addEvaluation, updateEvaluation, deleteEvaluation, updateSubject, updateSubjectAbsences, deleteSubject,
  } = useData();
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editingState, setEditingState] = useState<{
    id: string;
    focus: "title" | "grade";
  } | null>(null);
  const [deletingEval, setDeletingEval] = useState<Evaluation | null>(null);
  const [subjectFormOpen, setSubjectFormOpen] = useState(false);
  const [deletingSubject, setDeletingSubject] = useState(false);
  const editingEval = editingState
    ? evaluations.find((e) => e.id === editingState.id) ?? null
    : null;

  const subject = subjects.find((s) => s.id === subjectId);
  const metrics = useMemo(
    () => (subject ? calculateSubjectMetrics(subject, evaluations, minPassingGrade) : null),
    [subject, evaluations, minPassingGrade]
  );
  const subjectEvaluations = useMemo(
    () => sortEvaluations(evaluations.filter((e) => e.subject_id === subjectId)),
    [evaluations, subjectId]
  );

  if (loading) {
    return <div className="mx-auto max-w-3xl p-6 text-sm text-muted-foreground">Cargando…</div>;
  }

  if (!subject || !metrics) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <p className="mb-4">Materia no encontrada.</p>
        <Link href="/" className="underline">
          Volver al dashboard
        </Link>
      </div>
    );
  }

  const safeResourceUrl = getSafeExternalUrl(subject.resource_url);

  return (
    <div className="min-h-screen bg-zinc-100/80 dark:bg-background">
      <header className="sticky top-0 z-10 border-b border-zinc-200/80 bg-zinc-100/80 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090B]/85">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-3 px-4">
          <Link href="/" aria-label="Volver al dashboard" className="rounded-md p-1.5 hover:bg-muted">
            <ArrowLeft className="size-5" />
          </Link>
          <span className="size-3 rounded-full" style={{ backgroundColor: subject.color_hex }} />
          <h1 className="truncate font-semibold">{subject.name}</h1>
          <div className="ml-auto flex gap-1">
            <Button variant="ghost" size="icon-sm" aria-label="Editar materia" onClick={() => setSubjectFormOpen(true)}>
              <Pencil className="size-4" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Eliminar materia" onClick={() => setDeletingSubject(true)}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="pt-0">
            <div aria-hidden="true" className="h-1 w-full" style={{ backgroundColor: subject.color_hex }} />
            <CardContent className="flex flex-col gap-3">
              <p
                className={
                  metrics.isPassing
                    ? "font-heading text-3xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400"
                    : "font-heading text-3xl font-bold text-foreground tabular-nums"
                }
              >
                {metrics.earnedPoints}
                <span className="text-sm font-normal text-muted-foreground"> / 100</span>
              </p>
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
                    ? "text-sm font-medium text-emerald-600 dark:text-emerald-400"
                    : "text-sm text-muted-foreground"
                }
              >
                {metrics.isPassing
                  ? "¡Ya alcanzaste la nota mínima!"
                  : `Te faltan ${metrics.pointsNeededToPass} pts para aprobar (mín. ${metrics.minPassingGrade})`}
              </p>
              {(subject.professor || safeResourceUrl) && (
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                  {subject.professor && (
                    <span className="inline-flex items-center gap-1">
                      <User className="size-3.5" /> {subject.professor}
                    </span>
                  )}
                  {safeResourceUrl && (
                    <a
                      href={safeResourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
                    >
                      <FolderOpen className="size-3.5" /> Carpeta de estudio <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <AbsenceControl
            subjectName={subject.name}
            absencesCount={subject.absences_count}
            maxAbsences={subject.max_absences}
            onChange={(next) => void updateSubjectAbsences(subject.id, next)}
            variant="full"
            className="justify-center bg-card"
          />
        </div>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Evaluaciones</h2>
              <p className="text-xs text-muted-foreground">
                Haz clic en una evaluación para ingresar o editar su nota, peso, título o fecha.
              </p>
            </div>
            <Button size="sm" onClick={() => setFormOpen(true)}>
              <Plus className="size-4" /> Agregar evaluación
            </Button>
          </div>

          <Card>
            <CardContent className="px-0">
              {subjectEvaluations.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Aún no hay evaluaciones en esta materia.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Evaluación</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead className="text-right">Peso</TableHead>
                      <TableHead className="text-right">Nota</TableHead>
                      <TableHead className="text-right">Estado</TableHead>
                      <TableHead className="w-20"><span className="sr-only">Acciones</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subjectEvaluations.map((ev) => {
                      const graded = ev.status === "graded" && ev.earned_score !== null;
                      return (
                        <TableRow
                          key={ev.id}
                          className="cursor-pointer"
                          onClick={() => setEditingState({ id: ev.id, focus: "grade" })}
                        >
                          <TableCell className="font-medium">
                            <button
                              type="button"
                              className="cursor-pointer text-left outline-none hover:underline focus-visible:underline"
                              aria-label={(graded ? "Editar nota o datos de " : "Calificar o editar ") + ev.title}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingState({ id: ev.id, focus: "grade" });
                              }}
                            >
                              {ev.title}
                            </button>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{formatDate(ev.due_date)}</TableCell>
                          <TableCell className="text-right tabular-nums">{ev.weight_percentage}%</TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {graded ? (
                              <>
                                {ev.earned_score}/{ev.max_score}
                                <span className="block text-xs text-muted-foreground">
                                  +{calculateEvaluationPoints(ev.earned_score!, ev.max_score, ev.weight_percentage)} pts
                                </span>
                              </>
                            ) : (
                              <span className="text-xs text-muted-foreground">Sin calificar</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {graded ? (
                              <Badge className="border-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                Calificada
                              </Badge>
                            ) : (
                              <Badge className="border-0 bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                Pendiente
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={"Editar " + ev.title}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingState({ id: ev.id, focus: "title" });
                              }}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={"Eliminar " + ev.title}
                              onClick={(e) => { e.stopPropagation(); setDeletingEval(ev); }}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </section>
      </main>

      <EvaluationFormModal
        open={formOpen}
        subjects={subjects}
        evaluations={evaluations}
        defaultSubjectId={subjectId}
        lockSubject
        onOpenChange={setFormOpen}
        onSubmit={async (input) => {
          const ok = await addEvaluation(input);
          if (ok) {
            setFormOpen(false);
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
        defaultSubjectId={subjectId}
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

      <SubjectFormModal
        open={subjectFormOpen}
        subject={subject}
        globalMinPassingGrade={minPassingGrade}
        onOpenChange={setSubjectFormOpen}
        onSubmit={async (input) => {
          const ok = await updateSubject(subject.id, input);
          if (ok) {
            setSubjectFormOpen(false);
            toast.success("Materia actualizada");
          }
        }}
      />

      <ConfirmDialog
        open={deletingSubject}
        title={`¿Eliminar ${subject.name}?`}
        description="Se eliminarán también todas sus evaluaciones. Esta acción no se puede deshacer."
        onCancel={() => setDeletingSubject(false)}
        onConfirm={async () => {
          const ok = await deleteSubject(subject.id);
          setDeletingSubject(false);
          if (ok) {
            toast.success("Materia eliminada");
            router.push("/");
          }
        }}
      />
    </div>
  );
}
