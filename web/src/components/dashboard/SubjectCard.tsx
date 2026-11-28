"use client";

import { FlaskConical, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AbsenceControl } from "@/components/subjects/AbsenceControl";
import type { SubjectMetrics } from "@/lib/academic-math";

interface SubjectCardProps {
  metrics: SubjectMetrics;
  onOpenDetail: () => void;
  onSimulate: () => void;
  onUpdateAbsences: (nextCount: number) => void;
  /** Cantidad de evaluaciones registradas (pendientes y calificadas) */
  evaluationCount?: number;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function SubjectCard({
  metrics,
  onOpenDetail,
  onSimulate,
  onUpdateAbsences,
  evaluationCount,
  onEdit,
  onDelete,
}: SubjectCardProps) {
  const { subject, earnedPoints, evaluatedWeight, minPassingGrade, pointsNeededToPass, isPassing } = metrics;
  const clampedPoints = Math.min(100, Math.max(0, earnedPoints));

  return (
    <Card className="relative cursor-pointer border-zinc-200/90 bg-white pt-0 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md dark:border-zinc-800/80 dark:bg-[#121215] dark:hover:border-zinc-700/80">
      {/* Acento superior elegante con el color elegido de la materia */}
      <div
        aria-hidden="true"
        className="h-1 w-full shrink-0"
        style={{
          backgroundColor: subject.color_hex,
        }}
      />
      <CardHeader className="pb-0">
        <CardTitle className="flex min-w-0 items-center gap-2.5 text-base font-semibold tracking-tight">
          <span
            className="size-2.5 shrink-0 rounded-full ring-2 ring-card"
            style={{ backgroundColor: subject.color_hex }}
          />
          {/* Botón estirado: toda la tarjeta abre el panel lateral de detalle */}
          <button
            type="button"
            onClick={onOpenDetail}
            className="truncate text-left outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {subject.name}
          </button>
        </CardTitle>
        {(onEdit || onDelete) && (
          <div className="relative z-10 col-start-2 row-span-2 row-start-1 flex gap-0.5 self-start justify-self-end transition-opacity sm:opacity-0 sm:group-hover/card:opacity-100 sm:focus-within:opacity-100">
            {onEdit && (
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground hover:text-foreground"
                aria-label={`Editar ${subject.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
              >
                <Pencil className="size-3.5" />
              </Button>
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground hover:text-destructive"
                aria-label={`Eliminar ${subject.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p
            className={
              isPassing
                ? "font-heading text-3xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400"
                : "font-heading text-3xl font-bold tracking-tight text-foreground tabular-nums"
            }
          >
            {earnedPoints}
            <span className="text-sm font-normal text-muted-foreground"> / 100</span>
          </p>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {evaluatedWeight}% evaluado
          </span>
        </div>

        {/* Barra de progreso con el color de la materia y marcador en la nota mínima */}
        <div
          className="relative py-1"
          role="progressbar"
          aria-label={`Progreso de ${subject.name}`}
          aria-valuenow={clampedPoints}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800/90">
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-out"
              style={{
                width: `${clampedPoints}%`,
                backgroundColor: subject.color_hex,
              }}
            />
          </div>
          <div
            className="absolute top-0.5 h-3 w-0.5 -translate-x-1/2 rounded-full bg-foreground/45"
            style={{ left: `${Math.min(100, Math.max(0, minPassingGrade))}%` }}
            title={`Nota mínima: ${minPassingGrade}`}
          />
        </div>

        {/* Contexto: acento esmeralda vibrante cuando está aprobada */}
        <div className="flex flex-col gap-1">
          {isPassing ? (
            <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Nota mínima alcanzada
            </p>
          ) : (
            <p className="text-xs text-muted-foreground tabular-nums">
              Faltan {pointsNeededToPass} pts para aprobar (mín. {minPassingGrade})
            </p>
          )}
          {evaluationCount !== undefined && (
            <p className="text-[11px] text-muted-foreground/80 tabular-nums">
              {evaluationCount} {evaluationCount === 1 ? "evaluación registrada" : "evaluaciones registradas"}
            </p>
          )}
        </div>

        {/* Mini-control rápido de inasistencias (- / +) con alerta visual */}
        <AbsenceControl
          subjectName={subject.name}
          absencesCount={subject.absences_count}
          maxAbsences={subject.max_absences}
          onChange={onUpdateAbsences}
          variant="compact"
        />

        <Button
          variant="outline"
          size="sm"
          className="relative z-10 mt-auto w-full gap-1.5 border-zinc-200/90 bg-zinc-50/70 text-xs font-medium hover:border-violet-500/40 hover:bg-violet-500/8 hover:text-violet-700 dark:border-zinc-800/80 dark:bg-[#09090B]/60 dark:hover:border-violet-500/40 dark:hover:bg-violet-500/10 dark:hover:text-violet-300"
          onClick={(e) => {
            e.stopPropagation();
            onSimulate();
          }}
        >
          <FlaskConical className="size-3.5 text-violet-600 dark:text-violet-400" /> Simulador de notas
        </Button>
      </CardContent>
    </Card>
  );
}
