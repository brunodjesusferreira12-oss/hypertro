"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Dumbbell, Folder, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { deleteExerciseAction } from "@/app/actions";
import { Button, Card, EmptyState, Input } from "@/components/ui";
import { exerciseThumbnail } from "@/lib/media";
import type { Exercise } from "@/lib/types";
import { formatMuscleGroup, muscleGroups, normalizeText } from "@/lib/utils";

type SourceFilter = "Todos" | "Hypertro" | "Meus";

function groupByMuscle(exercises: Exercise[]) {
  const map = new Map<string, Exercise[]>();
  exercises.forEach((exercise) => {
    const key = exercise.primary_muscle || "Outros";
    map.set(key, [...(map.get(key) || []), exercise]);
  });

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
    .map(([name, groupExercises]) => ({
      name,
      exercises: groupExercises.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    }));
}

export function ExerciseList({ exercises }: { exercises: Exercise[] }) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("Todos");
  const [source, setSource] = useState<SourceFilter>("Todos");
  const [openFolder, setOpenFolder] = useState("Peito");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return exercises.filter((exercise) => {
      const q = normalizeText(query.trim());
      const matchesQuery =
        q.length === 0 ||
        normalizeText(exercise.name).includes(q) ||
        normalizeText(exercise.primary_muscle).includes(q) ||
        normalizeText(formatMuscleGroup(exercise.primary_muscle)).includes(q) ||
        normalizeText(exercise.equipment || "").includes(q);
      const matchesMuscle = muscle === "Todos" || normalizeText(exercise.primary_muscle) === normalizeText(muscle);
      const matchesSource =
        source === "Todos" ||
        (source === "Hypertro" && exercise.is_system) ||
        (source === "Meus" && !exercise.is_system);
      return matchesQuery && matchesMuscle && matchesSource;
    });
  }, [exercises, muscle, query, source]);

  const groups = useMemo(() => groupByMuscle(filtered), [filtered]);
  const activeFolder = query || muscle !== "Todos" ? groups[0]?.name : openFolder;

  function removeExercise(id: string) {
    startTransition(() => {
      void deleteExerciseAction(id);
    });
  }

  if (exercises.length === 0) {
    return (
      <EmptyState
        title="Biblioteca ainda vazia"
        description="Execute o seed da biblioteca Hypertro no Supabase ou cadastre seu primeiro exercício próprio."
        action={
          <Link href="/exercises/new">
            <Button>
              <Plus size={18} /> Novo exercício
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid gap-3">
      <Card className="grid gap-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <Input className="pl-14" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar exercício" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(["Todos", "Hypertro", "Meus"] as const).map((item) => (
            <button
              key={item}
              onClick={() => setSource(item)}
              className={`rounded-xl border px-4 py-3 text-sm font-bold ${
                source === item
                  ? "border-[var(--primary)] bg-[rgba(125,224,71,0.14)] text-[var(--primary)]"
                  : "border-[var(--border)] bg-white/5 text-[var(--muted)]"
              }`}
            >
              {formatMuscleGroup(item) || item}
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
          {["Todos", ...muscleGroups].map((item) => (
            <button
              key={item}
              onClick={() => setMuscle(item)}
              className={`shrink-0 rounded-xl border px-4 py-2 text-sm font-bold ${
                muscle === item
                  ? "border-[var(--primary)] bg-[rgba(125,224,71,0.14)] text-[var(--primary)]"
                  : "border-[var(--border)] bg-white/5 text-[var(--muted)]"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <div className="text-xs text-[var(--muted)]">
          {filtered.length} exercício(s) em {groups.length} pasta(s)
        </div>
        <Link href="/exercises/new" className="text-sm font-black text-[var(--primary)]">
          Novo
        </Link>
      </div>

      <div className="grid gap-3">
        {groups.map((group) => {
          const isOpen = activeFolder === group.name;
          const officialCount = group.exercises.filter((exercise) => exercise.is_system).length;
          return (
            <Card key={group.name} className="overflow-hidden rounded-[20px] p-0">
              <button
                type="button"
                onClick={() => setOpenFolder(isOpen ? "" : group.name)}
                className="flex w-full items-center gap-3 p-3.5 text-left"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-[rgba(125,224,71,0.13)] text-[var(--primary)]">
                  <Folder size={28} fill="currentColor" fillOpacity={0.24} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-xl">{formatMuscleGroup(group.name)}</strong>
                  <span className="text-xs text-[var(--muted)]">
                    {group.exercises.length} exercício(s) • {officialCount} Hypertro
                  </span>
                </span>
                {isOpen ? <ChevronDown className="text-[var(--primary)]" /> : <ChevronRight className="text-[var(--muted)]" />}
              </button>

              {isOpen ? (
                <div className="grid gap-2 border-t border-white/10 p-3">
                  {group.exercises.map((exercise) => (
                    <div key={exercise.id} className="flex items-center gap-3 rounded-xl bg-white/5 p-2.5">
                      {exerciseThumbnail(exercise.video_url, exercise.image_url) ? (
                        <img
                          src={exerciseThumbnail(exercise.video_url, exercise.image_url) || ""}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="size-16 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="grid size-16 place-items-center rounded-xl bg-[rgba(125,224,71,0.12)] text-[var(--primary)]">
                          <Dumbbell />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-black">{exercise.name}</h3>
                        <p className="truncate text-xs text-[var(--muted)]">
                          {exercise.equipment} • {exercise.is_system ? "Hypertro" : "Meu exercício"}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          <span className="rounded-full bg-[rgba(125,224,71,0.12)] px-2 py-1 text-[10px] font-black uppercase tracking-wide text-[var(--primary)]">
                            {exercise.default_sets}x {exercise.default_reps_min || "-"}-{exercise.default_reps_max || "-"}
                          </span>
                        </div>
                      </div>
                      {!exercise.is_system ? (
                        <div className="flex gap-2">
                          <Link
                            href={`/exercises/${exercise.id}/edit`}
                            prefetch={false}
                            className="grid size-10 place-items-center rounded-full bg-white/5 text-[var(--muted)]"
                          >
                            <Pencil size={18} />
                          </Link>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => removeExercise(exercise.id)}
                            className="grid size-10 place-items-center rounded-full bg-red-500/10 text-red-300"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>

      {groups.length === 0 ? (
        <p className="rounded-xl border border-[var(--border)] bg-white/5 p-3.5 text-xs text-[var(--muted)]">
          Nenhum exercício encontrado nesse filtro.
        </p>
      ) : null}
    </div>
  );
}
