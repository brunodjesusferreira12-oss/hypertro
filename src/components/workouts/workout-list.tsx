"use client";

import { useTransition } from "react";
import Link from "next/link";
import { ChevronRight, Clock3, Dumbbell, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { deleteWorkoutAction } from "@/app/actions";
import { Button, Card, EmptyState } from "@/components/ui";
import type { Workout } from "@/lib/types";
import { weekDays } from "@/lib/utils";

export function WorkoutList({ workouts }: { workouts: Workout[] }) {
  const [isPending, startTransition] = useTransition();

  if (workouts.length === 0) {
    return (
      <EmptyState
        title="Crie seu primeiro treino"
        description="Combine exercícios, séries, carga e descanso para começar a registrar sua evolução."
        action={
          <Link href="/workouts/new">
            <Button>
              <Plus size={18} /> Novo treino
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid gap-3">
      {workouts.map((workout) => (
        <Card key={workout.id} className="grid gap-3">
          <div className="flex items-start gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[rgba(125,224,71,0.13)] text-[var(--primary)]">
              <Dumbbell />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-black tracking-tight">{workout.name}</h2>
              <p className="text-xs text-[var(--muted)]">{workout.objective || "Treino personalizado"}</p>
            </div>
            <Link
              href={`/workouts/${workout.id}/session`}
              prefetch={false}
              className="grid size-12 place-items-center rounded-full bg-[var(--primary)] text-black"
            >
              <Play size={18} fill="currentColor" />
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-sm">
            <div className="rounded-xl bg-white/5 p-3">
              <strong className="block text-lg">{workout.workout_exercises?.length || 0}</strong>
              <span className="text-[var(--muted)]">exercícios</span>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <strong className="block text-lg">{workout.estimated_duration_minutes || 45}</strong>
              <span className="text-[var(--muted)]">min</span>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <strong className="block text-lg">{workout.days_of_week.length}</strong>
              <span className="text-[var(--muted)]">dias</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {workout.days_of_week.map((day) => (
              <span key={day} className="rounded-full border border-[var(--border)] bg-white/5 px-3 py-1 text-xs font-bold text-[var(--muted)]">
                {weekDays[day]}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
              <Clock3 size={17} />
              Descanso padrao: {workout.workout_exercises?.[0]?.rest_seconds || 90}s
            </div>
            <div className="flex gap-2">
              <Link
                href={`/workouts/${workout.id}/edit`}
                prefetch={false}
                className="grid size-10 place-items-center rounded-full bg-white/5 text-[var(--muted)]"
              >
                <Pencil size={18} />
              </Link>
              <button
                type="button"
                disabled={isPending}
                onClick={() => startTransition(() => void deleteWorkoutAction(workout.id))}
                className="grid size-10 place-items-center rounded-full bg-red-500/10 text-red-300"
              >
                <Trash2 size={18} />
              </button>
              <Link
                href={`/workouts/${workout.id}/session`}
                prefetch={false}
                className="grid size-10 place-items-center rounded-full border border-white/10"
              >
                <ChevronRight size={20} />
              </Link>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
