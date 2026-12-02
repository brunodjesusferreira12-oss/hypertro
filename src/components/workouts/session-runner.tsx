"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Home,
  MoreHorizontal,
  Play,
  Timer,
  UserRound
} from "lucide-react";
import { completeWorkoutSessionAction } from "@/app/actions";
import { makeCompletionRequest } from "@/lib/completion-request";
import type { CompleteWorkoutSessionInput } from "@/lib/schemas";
import { Button, EmptyState, Input } from "@/components/ui";
import { resolveExerciseMedia } from "@/lib/media";
import type { Workout } from "@/lib/types";
import { cn, formatMuscleGroup } from "@/lib/utils";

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

function WorkoutTimer({ startedAt, progress }: { startedAt: Date; progress: number }) {
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.floor((Date.now() - startedAt.getTime()) / 1000)));

  useEffect(() => {
    const update = () => setSeconds(Math.max(0, Math.floor((Date.now() - startedAt.getTime()) / 1000)));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  return (
    <div
      className="grid size-[5.55rem] place-items-center rounded-full p-1.5"
      style={{
        background: `conic-gradient(var(--primary) ${progress}%, rgba(255,255,255,0.12) 0)`
      }}
    >
      <div className="grid size-full place-items-center rounded-full bg-[#080d12] text-center shadow-inner">
        <div>
          <strong className="block text-[1.35rem] font-black leading-none">{formatTimer(seconds)}</strong>
          <span className="text-[12px] text-[var(--muted)]">tempo total</span>
        </div>
      </div>
    </div>
  );
}

export function SessionRunner({ workout }: { workout: Workout }) {
  const router = useRouter();
  const [startedAt] = useState(() => new Date());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [activeVideoExerciseId, setActiveVideoExerciseId] = useState<string | null>(null);
  const [restLeft, setRestLeft] = useState(0);
  const [isPending, startTransition] = useTransition();
  const pendingCompletion = useRef<CompleteWorkoutSessionInput | null>(null);
  const submitting = useRef(false);
  const items = workout.workout_exercises || [];

  const [sets, setSets] = useState<SetState[]>(() =>
    items.flatMap((item) =>
      Array.from({ length: item.sets }, (_, index) => ({
        workout_exercise_id: item.id,
        exercise_id: item.exercise_id,
        set_number: index + 1,
        set_type: "Normal",
        weight_kg: null,
        reps: item.target_reps_min,
        rest_seconds: item.rest_seconds,
        done: false
      }))
    )
  );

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
    if (pendingCompletion.current) return;
    setSets((previous) =>
      previous.map((set) =>
        set.workout_exercise_id === current.id && set.set_number === setNumber
          ? { ...set, [field]: value === "" ? null : Number(value) }
          : set
      )
    );
  }

  function completeSet() {
    if (pendingCompletion.current) return;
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
    if (submitting.current) return;
    const doneSets = sets.filter((set) => set.done);
    if (!pendingCompletion.current && doneSets.length === 0) {
      setMessage("Conclua ao menos uma série antes de finalizar.");
      return;
    }
    if (!pendingCompletion.current) {
      pendingCompletion.current = makeCompletionRequest(
        crypto.randomUUID(), workout.id, startedAt, new Date(),
        doneSets.map(({ done, ...set }) => set)
      );
    }
    const request = pendingCompletion.current;
    submitting.current = true;
    startTransition(async () => {
      try {
        const result = await completeWorkoutSessionAction(request);
        setMessage(result.message);
        if (result.ok) {
          router.push("/statistics");
          router.refresh();
        } else if (result.completionRetry === "edit") {
          pendingCompletion.current = null;
        }
      } catch {
        setMessage("Salvamento não confirmado. Finalize novamente nesta tela para reenviar a mesma solicitação.");
      } finally {
        submitting.current = false;
      }
    });
  }

  const media = resolveExerciseMedia(current.exercises?.video_url, current.exercises?.image_url);
  const exerciseProgress = Math.round(((currentIndex + 1) / items.length) * 100);
  const displayProgress = Math.max(progress, exerciseProgress);
  const timerProgress = Math.max(7, Math.min(100, displayProgress));
  const progressWidth = `${Math.max(displayProgress, 7)}%`;
  const subtitle = workout.objective ? `Treino • ${workout.objective}` : "Treino • Hypertro";
  const completedSetsLabel = completedSets === 1 ? "1 série salva" : `${completedSets} séries salvas`;

  return (
    <div className="-mx-3.5 min-h-dvh overscroll-y-auto bg-[radial-gradient(circle_at_50%_0%,rgba(125,224,71,0.09),transparent_19rem),#05090c] px-4 pb-[17rem] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="grid gap-5">
        <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center">
          <button onClick={() => router.back()} className="grid size-11 place-items-center rounded-2xl text-white">
            <ChevronLeft size={34} strokeWidth={2.7} />
          </button>
          <div className="text-center">
            <h1 className="text-[1.55rem] font-black leading-tight tracking-tight">{workout.name}</h1>
            <p className="mt-1 text-base text-[var(--muted)]">
              {subtitle.split(" • ")[0]} <span className="mx-1 text-[var(--primary)]">•</span> {subtitle.split(" • ")[1]}
            </p>
          </div>
          <button className="grid size-11 place-items-center rounded-full border border-white/10 bg-white/5">
            <MoreHorizontal size={22} />
          </button>
        </div>

        <div className="grid grid-cols-[5.75rem_1fr] items-center gap-4">
          <WorkoutTimer startedAt={startedAt} progress={timerProgress} />

          <div className="min-w-0">
            <div className="mb-2.5 flex items-center justify-between gap-3 text-base text-white">
              <span>Progresso do treino</span>
              <span className="shrink-0">
                {currentIndex + 1} / {items.length} exercícios
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-white/12">
              <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: progressWidth }} />
            </div>
            <p className="mt-3 text-lg text-[var(--primary)]">{displayProgress}% concluído</p>
          </div>
        </div>
      </header>

      <section className="glass-card mt-5 rounded-[24px] border-white/15 p-3">
        <div className="mb-3 flex items-center justify-between px-1">
          <span className="rounded-lg bg-[rgba(125,224,71,0.2)] px-2.5 py-1 text-[11px] font-black uppercase text-[var(--primary)]">
            Exercício atual
          </span>
          <span className="text-base text-white">{current.sets} séries</span>
        </div>
        <h2 className="px-1 text-[1.55rem] font-black leading-tight tracking-tight">{current.exercises?.name || "Exercício"}</h2>
        <p className="mt-2 flex items-center gap-2 px-1 text-base text-[var(--muted)]">
          <Activity size={18} /> {formatMuscleGroup(current.exercises?.primary_muscle) || "Grupo muscular"}
        </p>

        <div className="mt-4">
          <ExerciseMedia
            media={media}
            exerciseName={current.exercises?.name || "exercício"}
            active={activeVideoExerciseId === current.exercise_id}
            onPlay={() => setActiveVideoExerciseId(current.exercise_id)}
          />
        </div>
      </section>

      <section className="mt-5 grid gap-2.5">
        <div className="flex items-center justify-between text-sm uppercase tracking-wide text-[var(--muted)]">
          <h2>Séries</h2>
          <span>
            Descanso sugerido: <strong className="text-[var(--primary)]">{restLeft || current.rest_seconds || 90}s</strong>
          </span>
        </div>

        {currentSets.map((set) => (
          <SetRow
            key={set.set_number}
            set={set}
            active={currentSet?.set_number === set.set_number}
            onChange={updateSet}
          />
        ))}
      </section>

      {message ? <p className="mt-4 rounded-xl border border-[var(--border)] bg-white/5 p-3 text-sm text-[var(--muted)]">{message}</p> : null}

      <div className="fixed inset-x-0 bottom-[4.9rem] z-40 mx-auto w-full max-w-md px-4">
        <div className="rounded-[18px] border border-white/12 bg-[#101820]/96 px-4 pb-2.5 pt-3.5 shadow-xl backdrop-blur-lg">
          <div className="grid grid-cols-[1fr_4.75rem_1fr] items-center gap-2">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((value) => Math.max(0, value - 1))}
              className="flex min-w-0 items-center gap-2 text-left disabled:opacity-50"
            >
              <ChevronLeft size={27} />
              <span className="min-w-0">
                <small className="block text-sm text-[var(--muted)]">Anterior</small>
                <strong className="block truncate text-sm font-black">{items[currentIndex - 1]?.exercises?.name || "Nenhum"}</strong>
              </span>
            </button>

            <button
              type="button"
              onClick={progress >= 100 ? finishWorkout : completeSet}
              disabled={isPending}
              className="grid justify-items-center gap-1"
            >
              <span className="grid size-[4rem] place-items-center rounded-full bg-[var(--primary)] text-black shadow-[0_0_28px_rgba(125,224,71,0.38)]">
                <Check size={31} strokeWidth={3.2} />
              </span>
              <span className="whitespace-nowrap text-sm font-medium">{progress >= 100 ? "Finalizar" : "Concluir série"}</span>
            </button>

            <button
              type="button"
              disabled={currentIndex === items.length - 1}
              onClick={() => setCurrentIndex((value) => Math.min(items.length - 1, value + 1))}
              className="flex min-w-0 items-center justify-end gap-2 text-right disabled:opacity-50"
            >
              <span className="min-w-0">
                <small className="block text-sm text-[var(--muted)]">Próximo</small>
                <strong className="block truncate text-sm font-black">{items[currentIndex + 1]?.exercises?.name || "Fim do treino"}</strong>
              </span>
              <ChevronRight size={27} />
            </button>
          </div>

          {progress < 100 && completedSets > 0 ? (
            <button
              type="button"
              onClick={finishWorkout}
              disabled={isPending}
              className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 text-sm font-black text-white transition hover:border-[rgba(125,224,71,0.3)] hover:bg-white/10 disabled:opacity-60"
            >
              Finalizar treino agora
              <span className="text-xs font-semibold text-[var(--muted)]">({completedSetsLabel})</span>
            </button>
          ) : null}
        </div>
      </div>

      <TrainingBottomNav />
    </div>
  );
}

function ExerciseMedia({
  media,
  exerciseName,
  active,
  onPlay
}: {
  media: ReturnType<typeof resolveExerciseMedia>;
  exerciseName: string;
  active: boolean;
  onPlay: () => void;
}) {
  const frameClass =
    "relative aspect-[1.62/1] w-full overflow-hidden rounded-[18px] bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.08),transparent_58%),#0b1117]";

  if (media?.type === "youtube" && active) {
    return (
      <div className={frameClass}>
        <iframe
          src={`${media.embedUrl}&autoplay=1`}
          title={exerciseName}
          className="h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  if (media?.type === "youtube") {
    return (
      <button type="button" onClick={onPlay} className={`${frameClass} group block text-left`} aria-label={`Reproduzir vídeo de ${exerciseName}`}>
        <img src={media.thumbnailUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-center opacity-88 transition group-hover:scale-105" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <span className="absolute left-1/2 top-1/2 grid size-[4.5rem] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-[var(--primary)] bg-[rgba(125,224,71,0.35)] text-white shadow-[0_0_34px_rgba(125,224,71,0.42)] backdrop-blur-sm">
          <Play size={36} fill="currentColor" />
        </span>
      </button>
    );
  }

  if (media?.type === "video") {
    return (
      <div className={frameClass}>
        <video src={media.url} className="h-full w-full object-cover object-center" controls muted playsInline preload="metadata" />
      </div>
    );
  }

  if (media?.type === "image") {
    return (
      <div className={frameClass}>
        <img src={media.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-center" />
      </div>
    );
  }

  if (media?.type === "external" && media.fallbackImageUrl) {
    return (
      <a href={media.url} target="_blank" rel="noreferrer" className={frameClass}>
        <img src={media.fallbackImageUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-center" />
        <span className="absolute inset-x-4 bottom-4 rounded-xl bg-black/70 px-3 py-2 text-center text-xs font-black text-white">
          Abrir vídeo
        </span>
      </a>
    );
  }

  return (
    <div className={`${frameClass} grid place-items-center text-[var(--primary)]`}>
      <Dumbbell size={76} />
    </div>
  );
}

function SetRow({
  set,
  active,
  onChange
}: {
  set: SetState;
  active: boolean;
  onChange: (setNumber: number, field: "weight_kg" | "reps" | "rest_seconds", value: string) => void;
}) {
  return (
    <div
      className={cn(
        "glass-card grid min-h-[5.45rem] grid-cols-[2.75rem_minmax(4.4rem,1fr)_5.65rem_5.65rem_2.9rem_0.7rem] items-center gap-1.5 rounded-[16px] px-2.5 py-2.5",
        active && "border-[var(--primary)] shadow-[0_0_0_1px_rgba(125,224,71,0.35),0_0_28px_rgba(125,224,71,0.14)]"
      )}
    >
      <div
        className={cn(
          "grid size-10 place-items-center rounded-full border border-white/12 bg-white/5 text-sm font-black text-[var(--muted)]",
          active && "border-[var(--primary)] bg-[var(--primary)] text-white",
          set.done && "border-[var(--primary)] bg-[var(--primary)] text-white"
        )}
      >
        {set.done ? <Check size={19} /> : set.set_number}
      </div>

      <div className="min-w-0">
        <strong className="block truncate text-base">Série {set.set_number}</strong>
        <p className="truncate text-sm text-[var(--muted)]">{set.set_type}</p>
      </div>

      <SetInput
        label="repetições"
        value={set.reps}
        onChange={(value) => onChange(set.set_number, "reps", value)}
      />
      <SetInput
        label="kg (se aplicável)"
        value={set.weight_kg}
        placeholder="—"
        onChange={(value) => onChange(set.set_number, "weight_kg", value)}
      />

      <span className="flex items-center justify-end gap-1 text-sm text-[var(--muted)]">
        <Timer size={17} /> {set.rest_seconds}s
      </span>
      <MoreHorizontal size={19} className="text-white" />
    </div>
  );
}

function SetInput({
  label,
  value,
  placeholder,
  onChange
}: {
  label: string;
  value: number | null;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid h-[3.6rem] place-items-center rounded-xl border border-white/14 bg-white/[0.03] px-2 text-center">
      <span className="text-[10px] leading-none text-[var(--muted)]">{label}</span>
      <Input
        type="number"
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 min-h-0 border-0 bg-transparent p-0 text-center text-lg font-black focus:ring-0"
      />
    </label>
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
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#071016]/97 px-3 pb-[max(0.7rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-lg">
      <div className="mx-auto grid max-w-md grid-cols-5 items-end gap-1">
        {items.map((item) => (
          <Link
            href={item.href}
            key={item.href}
            className={cn("grid justify-items-center gap-0.5 text-xs font-semibold text-[var(--muted)]", item.active && "text-[var(--primary)]")}
          >
            <item.icon size={25} strokeWidth={item.active ? 3 : 2.5} />
            <span>{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
