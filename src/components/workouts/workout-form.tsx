"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, CheckCircle2, ChevronDown, ChevronRight, Dumbbell, Folder, Plus, Search } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { createWorkoutAction, updateWorkoutAction } from "@/app/actions";
import { Button, Card, EmptyState, Field, Input, Textarea } from "@/components/ui";
import { exerciseThumbnail } from "@/lib/media";
import { workoutSchema, type WorkoutFormValues, type WorkoutInput } from "@/lib/schemas";
import type { Exercise, Workout } from "@/lib/types";
import { cn, formatMuscleGroup, normalizeText, weekDays } from "@/lib/utils";

type ExerciseGroup = {
  name: string;
  exercises: Exercise[];
};

function groupByMuscle(exercises: Exercise[]): ExerciseGroup[] {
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

function normalizeSelected(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") return [value];
  return [];
}

export function WorkoutForm({
  exercises,
  initialData,
  mode = "create"
}: {
  exercises: Exercise[];
  initialData?: Workout;
  mode?: "create" | "edit";
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<"Todos" | "Hypertro" | "Meus">("Todos");
  const [openFolder, setOpenFolder] = useState<string>("Peito");
  const selectedExerciseIds = initialData?.workout_exercises?.map((item) => item.exercise_id) || [];
  const firstPrescription = initialData?.workout_exercises?.[0];
  const {
    control,
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<WorkoutFormValues, unknown, WorkoutInput>({
    resolver: zodResolver(workoutSchema),
    defaultValues: {
      name: initialData?.name || "",
      objective: initialData?.objective || "",
      muscle_groups: initialData?.muscle_groups?.join(", ") || "",
      estimated_duration_minutes: initialData?.estimated_duration_minutes || 50,
      days_of_week: initialData?.days_of_week || [1, 3, 5],
      exercise_ids: selectedExerciseIds,
      sets: firstPrescription?.sets || 4,
      target_reps_min: firstPrescription?.target_reps_min || 8,
      target_reps_max: firstPrescription?.target_reps_max || 12,
      rest_seconds: firstPrescription?.rest_seconds || 90,
      notes: initialData?.notes || ""
    }
  });

  const selectedDays = normalizeSelected(useWatch({ control, name: "days_of_week" })).map(Number);
  const selectedExercises = normalizeSelected(useWatch({ control, name: "exercise_ids" }));

  const filteredExercises = useMemo(() => {
    return exercises.filter((exercise) => {
      const matchesSource =
        source === "Todos" ||
        (source === "Hypertro" && exercise.is_system) ||
        (source === "Meus" && !exercise.is_system);
      const q = normalizeText(query.trim());
      const matchesQuery =
        q.length === 0 ||
        normalizeText(exercise.name).includes(q) ||
        normalizeText(exercise.primary_muscle).includes(q) ||
        normalizeText(formatMuscleGroup(exercise.primary_muscle)).includes(q) ||
        normalizeText(exercise.equipment || "").includes(q);
      return matchesSource && matchesQuery;
    });
  }, [exercises, query, source]);

  const groups = useMemo(() => groupByMuscle(filteredExercises), [filteredExercises]);
  const activeFolder = query ? groups[0]?.name : openFolder;

  async function onSubmit(values: WorkoutInput) {
    setLoading(true);
    setMessage(null);
    const result =
      mode === "edit" && initialData
        ? await updateWorkoutAction(initialData.id, values)
        : await createWorkoutAction(values);
    setLoading(false);
    setMessage(result.message);

    if (result.ok) {
      router.push("/workouts");
      router.refresh();
    }
  }

  if (exercises.length === 0) {
    return (
      <EmptyState
        title="Você precisa de exercícios primeiro"
        description="Execute o seed da biblioteca Hypertro ou cadastre movimentos próprios para montar treinos."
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
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      <Card className="grid gap-4">
        <h2 className="text-xl font-black">Detalhes do treino</h2>
        <Field label="Nome do treino" error={errors.name?.message}>
          <Input placeholder="Treino A - Peito e Tríceps" {...register("name")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Objetivo">
            <Input placeholder="Hipertrofia, Push Day..." {...register("objective")} />
          </Field>
          <Field label="Duração estimada" error={errors.estimated_duration_minutes?.message}>
            <Input type="number" min={10} max={300} {...register("estimated_duration_minutes")} />
          </Field>
        </div>
        <Field label="Grupos musculares" error={errors.muscle_groups?.message}>
          <Input placeholder="Peito, Tríceps, Ombros" {...register("muscle_groups")} />
        </Field>
        <Field label="Observações">
          <Textarea placeholder="Aquecimento, intensidade, foco técnico..." {...register("notes")} />
        </Field>
      </Card>

      <Card className="grid gap-4">
        <div className="flex items-center gap-3">
          <CalendarDays className="text-[var(--primary)]" />
          <h2 className="text-xl font-black">Dias da semana</h2>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {weekDays.map((day, index) => (
            <label
              key={day}
              className={cn(
                "grid min-h-12 place-items-center rounded-xl border border-[var(--border)] bg-white/5 text-sm font-black text-[var(--muted)]",
                selectedDays.includes(index) && "border-[var(--primary)] bg-[rgba(125,224,71,0.13)] text-[var(--primary)]"
              )}
            >
              <input type="checkbox" value={index} className="sr-only" {...register("days_of_week")} />
              {day.slice(0, 3)}
            </label>
          ))}
        </div>
        {errors.days_of_week?.message ? <span className="text-sm text-red-300">{errors.days_of_week.message}</span> : null}
      </Card>

      <Card className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Dumbbell className="text-[var(--primary)]" />
            <h2 className="text-xl font-black">Biblioteca de exercícios</h2>
          </div>
          <span className="rounded-full bg-[rgba(125,224,71,0.14)] px-3 py-1 text-xs font-black text-[var(--primary)]">
            {selectedExercises.length} selecionado(s)
          </span>
        </div>

        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={19} />
          <Input className="pl-12" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nome, músculo ou equipamento" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(["Todos", "Hypertro", "Meus"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSource(item)}
              className={cn(
                "rounded-xl border px-3 py-3 text-sm font-bold",
                source === item
                  ? "border-[var(--primary)] bg-[rgba(125,224,71,0.14)] text-[var(--primary)]"
                  : "border-[var(--border)] bg-white/5 text-[var(--muted)]"
              )}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="grid gap-3">
          {groups.map((group) => {
            const isOpen = activeFolder === group.name;
            const selectedInGroup = group.exercises.filter((exercise) => selectedExercises.includes(exercise.id)).length;
            return (
              <div key={group.name} className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-black/10">
                <button
                  type="button"
                  onClick={() => setOpenFolder(isOpen ? "" : group.name)}
                  className="flex w-full items-center gap-3 px-4 py-4 text-left"
                >
                  <span className="grid size-12 place-items-center rounded-xl bg-[rgba(125,224,71,0.13)] text-[var(--primary)]">
                    <Folder size={24} fill="currentColor" fillOpacity={0.22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-lg">{formatMuscleGroup(group.name)}</strong>
                    <span className="text-sm text-[var(--muted)]">
                      {group.exercises.length} exercício(s)
                      {selectedInGroup ? ` • ${selectedInGroup} no treino` : ""}
                    </span>
                  </span>
                  {isOpen ? <ChevronDown className="text-[var(--primary)]" /> : <ChevronRight className="text-[var(--muted)]" />}
                </button>

                {isOpen ? (
                  <div className="grid gap-2 border-t border-white/10 p-3">
                    {group.exercises.map((exercise) => {
                      const checked = selectedExercises.includes(exercise.id);
                      return (
                        <label
                          key={exercise.id}
                          className={cn(
                            "flex items-center gap-3 rounded-xl border border-transparent bg-white/5 p-2.5",
                            checked && "border-[var(--primary)] bg-[rgba(125,224,71,0.12)]"
                          )}
                        >
                          <input type="checkbox" value={exercise.id} className="sr-only" {...register("exercise_ids")} />
                          {exerciseThumbnail(exercise.video_url, exercise.image_url) ? (
                            <img
                              src={exerciseThumbnail(exercise.video_url, exercise.image_url) || ""}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="size-12 rounded-xl object-cover"
                            />
                          ) : (
                            <span className="grid size-12 place-items-center rounded-xl bg-black/20 text-[var(--primary)]">
                              <Dumbbell size={20} />
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <strong className="block truncate">{exercise.name}</strong>
                            <span className="block truncate text-xs text-[var(--muted)]">
                              {exercise.is_system ? "Hypertro" : "Meu exercício"} • {exercise.equipment || "Livre"} • {exercise.default_sets}x{" "}
                              {exercise.default_reps_min || "-"}-{exercise.default_reps_max || "-"}
                            </span>
                          </span>
                          {checked ? <CheckCircle2 className="shrink-0 text-[var(--primary)]" size={22} /> : null}
                        </label>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {groups.length === 0 ? (
          <p className="rounded-xl border border-[var(--border)] bg-white/5 p-4 text-sm text-[var(--muted)]">
            Nenhum exercício encontrado nesse filtro.
          </p>
        ) : null}
        {errors.exercise_ids?.message ? <span className="text-sm text-red-300">{errors.exercise_ids.message}</span> : null}
      </Card>

      <Card className="grid gap-4">
        <h2 className="text-xl font-black">Prescrição padrão</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label="Séries" error={errors.sets?.message}>
            <Input type="number" {...register("sets")} />
          </Field>
          <Field label="Reps mín." error={errors.target_reps_min?.message}>
            <Input type="number" {...register("target_reps_min")} />
          </Field>
          <Field label="Reps máx." error={errors.target_reps_max?.message}>
            <Input type="number" {...register("target_reps_max")} />
          </Field>
          <Field label="Descanso s" error={errors.rest_seconds?.message}>
            <Input type="number" {...register("rest_seconds")} />
          </Field>
        </div>
      </Card>

      {message ? <p className="rounded-xl border border-[var(--border)] bg-white/5 p-3 text-sm text-[var(--muted)]">{message}</p> : null}

      <div className="grid grid-cols-2 gap-4">
        <Button type="button" variant="secondary" onClick={() => router.push("/workouts")}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? "Salvando..." : mode === "edit" ? "Atualizar treino" : "Criar treino"}
        </Button>
      </div>
    </form>
  );
}
