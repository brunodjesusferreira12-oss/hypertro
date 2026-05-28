"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Pencil, Plus, Target, Trash2 } from "lucide-react";
import { deleteGoalAction } from "@/app/actions";
import { Button, Card, EmptyState } from "@/components/ui";
import type { Goal } from "@/lib/types";
import { formatDate, getGoalProgress } from "@/lib/utils";

export function GoalList({ goals }: { goals: Goal[] }) {
  const [isPending, startTransition] = useTransition();

  if (goals.length === 0) {
    return (
      <EmptyState
        title="Crie sua primeira meta"
        description="Defina objetivos de peso, frequência, carga, tempo ou massa muscular e acompanhe a evolução."
        action={
          <Link href="/goals/new">
            <Button>
              <Plus size={18} /> Nova meta
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid gap-4">
      {goals.map((goal) => {
        const progress = getGoalProgress(goal.start_value, goal.current_value, goal.target_value);
        return (
          <Card key={goal.id} className="grid gap-4">
            <div className="flex items-start gap-4">
              <div className="grid size-12 place-items-center rounded-xl bg-[rgba(125,224,71,0.13)] text-[var(--primary)]">
                <Target />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-black">{goal.title}</h2>
                <p className="text-sm text-[var(--muted)]">
                  {goal.status} {goal.due_date ? `• até ${formatDate(goal.due_date)}` : ""}
                </p>
              </div>
              <div className="text-right font-black">
                <span className="text-[var(--primary)]">{goal.current_value}</span> / {goal.target_value} {goal.unit}
              </div>
            </div>
            <div className="h-3 rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${progress}%` }} />
            </div>
            <div className="flex items-center justify-between text-sm text-[var(--muted)]">
              <span>{progress}% concluído</span>
              <div className="flex gap-2">
                <Link href={`/goals/${goal.id}/edit`} prefetch={false} className="grid size-10 place-items-center rounded-full bg-white/5">
                  <Pencil size={18} />
                </Link>
                <button
                  disabled={isPending}
                  onClick={() => startTransition(() => void deleteGoalAction(goal.id))}
                  className="grid size-10 place-items-center rounded-full bg-red-500/10 text-red-300"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
