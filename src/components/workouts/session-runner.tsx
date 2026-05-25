"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Dumbbell,
  Home,
  MoreHorizontal,
  Play,
  Timer,
  UserRound
} from "lucide-react";
import { completeWorkoutSessionAction } from "@/app/actions";
import { Button, EmptyState, Input } from "@/components/ui";
import { resolveExerciseMedia } from "@/lib/media";
import type { Workout } from "@/lib/types";
import { cn } from "@/lib/utils";

type SetState = {
  workout_exercise_id: string;
  exercise_id: string;
  set_number: number;
  set_type: string;
  weight_kg: number | null;
  reps: number | null;
  rest_seconds: number | null;
  done: boolean;
};

function formatTimer(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const sec = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${sec}`;
}

export function SessionRunner({ workout }: { workout: Workout }) {
  const router = useRouter();
  const [startedAt] = useState(() => new Date().toISOString());
  const [seconds, setSeconds] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [activeVideoExerciseId, setActiveVideoExerciseId] = useState<string | null>(null);
  const [restLeft, setRestLeft] = useState(0);
  const [isPending, startTransition] = useTransition();
  const items = workout.workout_exercises || [];

  const [sets, setSets] = useState<SetState[]>(() =>
    items.flatMap((item) => {
      const baseWeight = item.exercises?.default_weight_kg ?? item.target_weight_kg ?? 0;

      return Array.from({ length: item.sets }, (_, index) => ({
        workout_exercise_id: item.id,
        exercise_id: item.exercise_id,
        set_number: index + 1,
        set_type: "Normal",
        weight_kg: baseWeight,
        reps: item.target_reps_min,
        rest_seconds: item.rest_seconds,
        done: false
      }));
    })
  );

  useEffect(() => {
    const id = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (restLeft <= 0) return;
    const id = window.setInterval(() => setRestLeft((value) => Math.max(value - 1, 0)), 1000);
    return () => window.clearInterval(id);
  }, [restLeft]);

  const current = items[currentIndex];
  const currentSets = useMemo(() => sets.filter((set) => set.workout_exercise_id === current?.id), [current?.id, sets]);
  const completedSets = sets.filter((set) => set.done).length;
  const progress = sets.length > 0 ? Math.round((completedSets / sets.length) * 100) : 0;
  const currentSet = currentSets.find((set) => !set.done);

  if (!current || items.length === 0) {
    return (
      <EmptyState
        title="Treino sem exercícios"
        description="Adicione exercícios a este treino antes de iniciar uma sessão."
        action={<Button onClick={() => router.push(`/workouts/${workout.id}/edit`)}>Editar treino</Button>}
      />
    );
  }

  function updateSet(setNumber: number, field: "weight_kg" | "reps" | "rest_seconds", value: string) {
    setSets((previous) =>
      previous.map((set) =>
        set.workout_exercise_id === current.id && set.set_number === setNumber
          ? { ...set, [field]: value === "" ? null : Number(value) }
          : set
      )
    );
  }

  function completeSet() {
    if (!currentSet) {
      if (currentIndex < items.length - 1) setCurrentIndex((value) => value + 1);
      return;
    }

    setSets((previous) =>
      previous.map((set) =>
        set.workout_exercise_id === current.id && set.set_number === currentSet.set_number
          ? { ...set, done: true }
          : set
      )
    );
    setRestLeft(currentSet.rest_seconds || current.rest_seconds || 90);

    const willCompleteExercise = currentSets.filter((set) => !set.done).length === 1;
    if (willCompleteExercise && currentIndex < items.length - 1) {
      setCurrentIndex((value) => value + 1);
    }
  }

  function finishWorkout() {
    const doneSets = sets.filter((set) => set.done);
    if (doneSets.length === 0) {
      setMessage("Conclua ao menos uma série antes de finalizar.");
      return;
    }

    startTransition(async () => {
      const result = await completeWorkoutSessionAction({
        workout_id: workout.id,
        started_at: startedAt,
        ended_at: new Date().toISOString(),
        duration_seconds: seconds,
        sets: doneSets.map(({ done, ...set }) => set)
      });
      setMessage(result.message);
      if (result.ok) {
        router.push("/statistics");
        router.refresh();
      }
    });
  }

  const target = `${current.target_reps_min || 8} - ${current.target_reps_max || 12}`;
  const media = resolveExerciseMedia(current.exercises?.video_url, current.exercises?.image_url);
  const timerProgress = Math.min(100, progress);

  return (
    <div className="-mx-4 min-h-dvh overscroll-y-contain bg-[radial-gradient(circle_at_50%_0%,rgba(125,224,71,0.08),transparent_18rem),#05090c] px-3 pb-[12.5rem]">
      <header className="grid gap-4 pt-4">
        <div className="grid grid-cols-[2.5rem_1fr_2.5rem] items-center">
          <button onClick={() => router.back()} className="grid size-10 place-items-center rounded-2xl text-white">
            <ChevronLeft size={28} strokeWidth={2.6} />
          </button>
          <div className="text-center">
            <h1 className="text-[1.12rem] font-black leading-tight tracking-tight">{workout.name}</h1>
            <p className="mt-0.5 text-sm text-[var(--muted)]">{workout.objective || "Push Day"}</p>
          </div>
          <button className="grid size-10 place-items-center rounded-full border border-white/10 bg-white/5">
            <MoreHorizontal size={20} />
          </button>
        </div>

        <div className="grid grid-cols-[5.5rem_1fr] items-center gap-3">
          <div
            className="grid size-[5.35rem] place-items-center rounded-full p-1.5"
            style={{
              background: `conic-gradient(var(--primary) ${timerProgress}%, rgba(255,255,255,0.16) 0)`
            }}
          >
            <div className="grid size-full place-items-center rounded-full bg-[#080d12] text-center shadow-inner">
              <div>
                <strong className="block text-[1.2rem] font-black leading-none">{formatTimer(seconds)}</strong>
                <span className="text-[11px] text-[var(--muted)]">tempo total</span>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-3 text-sm text-[var(--muted)]">
              <span>Progresso do treino</span>
              <span className="shrink-0">
                {currentIndex + 1} / {items.length} exercícios
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/14">
              <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-sm text-[var(--muted)]">{progress}% concluído</p>
          </div>
        </div>
      </header>

      <section className="glass-card mt-4 rounded-[20px] border-white/15 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="rounded-lg bg-[rgba(125,224,71,0.2)] px-2.5 py-1 text-[10px] font-black uppercase text-[var(--primary)]">
            Exercício atual
          </span>
          <span className="text-sm text-white">{current.sets} séries</span>
        </div>
        <h2 className="text-[1.25rem] font-black leading-tight tracking-tight">{current.exercises?.name || "Exercício"}</h2>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[var(--muted)]">
          <Activity size={15} /> {current.exercises?.primary_muscle || "Grupo muscular"}
        </p>

        <div className="mt-3 grid grid-cols-[45%_1fr] items-center gap-3">
          <div className="relative h-32 overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.08),transparent_58%),#0b1117]">
            {media?.type === "youtube" && activeVideoExerciseId === current.exercise_id ? (
              <iframe
                src={`${media.embedUrl}&autoplay=1`}
                title={current.exercises?.name || "Video do exercicio"}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : media?.type === "youtube" ? (
              <button
                type="button"
                onClick={() => setActiveVideoExerciseId(current.exercise_id)}
                className="group relative block h-full w-full overflow-hidden text-left"
                aria-label={`Reproduzir vídeo de ${current.exercises?.name || "exercício"}`}
              >
                <img src={media.thumbnailUrl} alt="" className="h-full w-full object-cover object-center opacity-85 transition group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                <span className="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[var(--primary)] text-black shadow-[0_0_24px_rgba(125,224,71,0.45)]">
                  <Play size={24} fill="currentColor" />
                </span>
              </button>
            ) : media?.type === "video" ? (
              <video src={media.url} className="h-full w-full object-cover object-center" controls muted playsInline preload="metadata" />
            ) : media?.type === "image" ? (
              <img src={media.url} alt="" className="h-full w-full object-cover object-center" />
            ) : media?.type === "external" && media.fallbackImageUrl ? (
              <a href={media.url} target="_blank" rel="noreferrer" className="block h-full w-full">
                <img src={media.fallbackImageUrl} alt="" className="h-full w-full object-cover object-center" />
                <span className="absolute inset-x-3 bottom-3 rounded-xl bg-black/70 px-3 py-2 text-center text-xs font-black text-white">
                  Abrir vídeo
                </span>
              </a>
            ) : (
              <div className="grid h-full place-items-center text-[var(--primary)]">
                <Dumbbell size={54} />
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080d12]/35 to-transparent" />
          </div>

          <div className="grid gap-3">
            <div>
              <p className="text-xs text-[var(--muted)]">Carga padrão</p>
              <strong className="text-xl font-black">{current.exercises?.default_weight_kg ?? current.target_weight_kg ?? 0} kg</strong>
            </div>
            <div>
              <p className="text-xs text-[var(--muted)]">Repetições alvo</p>
              <strong className="text-xl font-black">{target}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-4 grid gap-2">
        <div className="flex items-center justify-between text-sm uppercase tracking-wide text-[var(--muted)]">
          <h2>Séries</h2>
          <span>
            Descanso sugerido: <strong className="text-[var(--primary)]">{restLeft || current.rest_seconds || 90}s</strong>
          </span>
        </div>

        {currentSets.map((set) => {
          const active = currentSet?.set_number === set.set_number;
          return (
            <div
              key={set.set_number}
              className={cn(
                "glass-card grid min-h-[4.25rem] items-center gap-2 rounded-xl px-2.5 py-2",
                active ? "grid-cols-[2.35rem_minmax(3.4rem,1fr)_10.35rem_2.55rem]" : "grid-cols-[2.35rem_minmax(4.5rem,1fr)_6.5rem_2.8rem_1rem]",
                active && "border-[var(--primary)] shadow-[0_0_0_1px_rgba(125,224,71,0.35),0_0_26px_rgba(125,224,71,0.14)]"
              )}
            >
              <div
                className={cn(
                  "grid size-9 place-items-center rounded-full border border-white/15 text-xs font-black text-[var(--muted)]",
                  set.done && "border-[var(--primary)] bg-[var(--primary)] text-white",
                  active && "border-[var(--primary)] bg-[rgba(125,224,71,0.18)] text-[var(--primary)]"
                )}
              >
                {set.done ? <Check size={18} /> : set.set_number}
              </div>

              <div className="min-w-0">
                <strong className="block truncate text-sm">Série {set.set_number}</strong>
                <p className="truncate text-xs text-[var(--muted)]">{set.set_type}</p>
              </div>

              {active ? (
                <div className="grid grid-cols-[3rem_1rem_3rem_1.65rem] items-center gap-1">
                  <Input
                    type="number"
                    value={set.weight_kg ?? ""}
                    onChange={(event) => updateSet(set.set_number, "weight_kg", event.target.value)}
                    className="h-9 min-h-0 rounded-lg border-[rgba(125,224,71,0.35)] bg-white/5 px-1 text-center text-sm font-bold"
                  />
                  <span className="text-xs text-white">kg</span>
                  <Input
                    type="number"
                    value={set.reps ?? ""}
                    onChange={(event) => updateSet(set.set_number, "reps", event.target.value)}
                    className="h-9 min-h-0 rounded-lg border-[rgba(125,224,71,0.35)] bg-white/5 px-1 text-center text-sm font-bold"
                  />
                  <span className="text-xs text-white">reps</span>
                </div>
              ) : (
                <div className="min-w-0">
                  <strong className="block truncate text-sm">
                    {set.weight_kg || 0} kg x {set.reps || 0}
                  </strong>
                  <p className="text-xs text-[var(--muted)]">{set.reps || 0} reps</p>
                </div>
              )}

              <span className="flex items-center gap-1 text-xs text-[var(--muted)]">
                <Timer size={15} /> {set.rest_seconds}s
              </span>
              {!active ? <MoreHorizontal size={18} className="text-white" /> : null}
            </div>
          );
        })}
      </section>

      {message ? <p className="mt-4 rounded-2xl border border-[var(--border)] bg-white/5 p-3 text-sm text-[var(--muted)]">{message}</p> : null}

      <div className="fixed inset-x-0 bottom-[4.8rem] z-40 mx-auto w-full max-w-md border border-white/12 bg-[#101820]/92 px-4 pb-2 pt-3 backdrop-blur-2xl">
        <div className="grid grid-cols-[1fr_4.6rem_1fr] items-center gap-2">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((value) => Math.max(0, value - 1))}
            className="flex min-w-0 items-center gap-2 text-left disabled:opacity-40"
          >
            <ChevronLeft size={24} />
            <span className="min-w-0">
              <small className="block text-xs text-[var(--muted)]">Anterior</small>
              <strong className="block truncate text-sm font-medium">{items[currentIndex - 1]?.exercises?.name || "Nenhum"}</strong>
            </span>
          </button>

          <button
            type="button"
            onClick={progress >= 100 ? finishWorkout : completeSet}
            disabled={isPending}
            className="grid justify-items-center gap-0.5"
          >
            <span className="grid size-[4rem] place-items-center rounded-full border-[6px] border-[rgba(125,224,71,0.25)] bg-[var(--primary)] text-black shadow-[0_0_20px_rgba(125,224,71,0.35)]">
              <Check size={30} strokeWidth={3} />
            </span>
            <span className="whitespace-nowrap text-sm font-medium">{progress >= 100 ? "Finalizar" : "Concluir série"}</span>
          </button>

          <button
            type="button"
            disabled={currentIndex === items.length - 1}
            onClick={() => setCurrentIndex((value) => Math.min(items.length - 1, value + 1))}
            className="flex min-w-0 items-center justify-end gap-2 text-right disabled:opacity-40"
          >
            <span className="min-w-0">
              <small className="block text-xs text-[var(--muted)]">Próximo</small>
              <strong className="block truncate text-sm font-medium">{items[currentIndex + 1]?.exercises?.name || "Fim do treino"}</strong>
            </span>
            <ChevronRight size={24} />
          </button>
        </div>
      </div>

      <TrainingBottomNav />
    </div>
  );
}

function TrainingBottomNav() {
  const items = [
    { href: "/workouts", label: "Treino", icon: Dumbbell, active: true },
    { href: "/exercises", label: "Exercícios", icon: Activity },
    { href: "/home", label: "Início", icon: Home },
    { href: "/statistics", label: "Estatísticas", icon: BarChart3 },
    { href: "/profile", label: "Perfil", icon: UserRound }
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#071016]/95 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-2xl">
      <div className="mx-auto grid max-w-md grid-cols-5 items-end gap-1">
        {items.map((item) => (
          <Link
            href={item.href}
            key={item.href}
            className={cn("grid justify-items-center gap-0.5 text-xs font-semibold text-[var(--muted)]", item.active && "text-[var(--primary)]")}
          >
            <item.icon size={24} strokeWidth={item.active ? 3 : 2.5} />
            <span>{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
