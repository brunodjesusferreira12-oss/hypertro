import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, CalendarDays, ChevronRight, Clock3, Dumbbell, Flame, Menu, Play, Target, TrendingUp } from "lucide-react";
import { Card, Metric, SectionTitle } from "@/components/ui";
import { demoImages, getAuthenticatedUser, getHomeData } from "@/lib/data";
import { estimateKcal, formatMinutes, getGoalProgress, weekDays } from "@/lib/utils";

export default async function HomePage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const data = await getHomeData(user);
  const firstName = data.profile.full_name?.split(" ")[0] || "Atleta";
  const today = new Date();
  const todaySessions = data.sessions.filter((session) => new Date(session.started_at).toDateString() === today.toDateString());
  const todaySeconds = todaySessions.reduce((sum, session) => sum + (session.duration_seconds || 0), 0);
  const todayMinutes = todaySeconds ? Math.round(todaySeconds / 60) : data.displayWorkout.estimated_duration_minutes || 45;
  const kcal = todaySeconds ? estimateKcal(todaySeconds) : 320;
  const exercisesDone = data.displayWorkout.workout_exercises?.length || data.exercises.length || 5;
  const completedGoals = data.goals.filter((goal) => goal.status === "completed").length || 2;
  const weeklyDone = data.sessions.filter((session) => {
    const started = new Date(session.started_at);
    const diff = today.getTime() - started.getTime();
    return diff <= 7 * 24 * 60 * 60 * 1000;
  }).length || 4;
  const mainGoal = data.goals[0];
  const goalProgress = mainGoal ? getGoalProgress(mainGoal.start_value, mainGoal.current_value, mainGoal.target_value) : 0;

  const nextWorkouts = data.workouts.slice(1, 4);
  const fallbackNext = [
    { name: "Costas e Biceps", day: "Amanha", minutes: 60, image: demoImages.back },
    { name: "Pernas", day: "Sexta-feira", minutes: 55, image: demoImages.legs },
    { name: "Ombros e Abdomen", day: "Sabado", minutes: 45, image: demoImages.shoulders }
  ];

  return (
    <div className="grid gap-6">
      <header className="flex items-center justify-between gap-4">
        <button className="grid size-12 place-items-center rounded-2xl text-white">
          <Menu size={32} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-3xl font-black tracking-tight">Bom dia, {firstName}!</h1>
          <p className="text-[var(--muted)]">Foque hoje, colha amanha.</p>
        </div>
        <div className="relative grid size-12 place-items-center rounded-2xl bg-white/5">
          <Bell />
          <span className="absolute right-2 top-2 size-3 rounded-full bg-[var(--primary)]" />
        </div>
        <img
          src={data.profile.avatar_url || demoImages.avatar}
          alt={data.profile.full_name || "Perfil"}
          className="size-14 rounded-2xl object-cover"
        />
      </header>

      <Card>
        <div className="mb-7 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CalendarDays className="text-[var(--primary)]" />
            <h2 className="text-lg font-black">Resumo de hoje</h2>
          </div>
          <Link href="/statistics" className="flex items-center gap-1 text-sm font-black text-[var(--primary)]">
            Ver semana <ChevronRight size={18} />
          </Link>
        </div>
        <div className="grid grid-cols-4 gap-3">
          <Metric label="kcal queimadas" value={String(kcal)} icon={<Flame size={23} fill="currentColor" />} />
          <Metric label="min de treino" value={String(todayMinutes)} icon={<Clock3 size={23} />} color="var(--info)" />
          <Metric label="exercicios" value={String(exercisesDone)} icon={<Dumbbell size={23} />} color="var(--purple)" />
          <Metric label="metas concluidas" value={`${completedGoals}/${Math.max(data.goals.length, 3)}`} icon={<Target size={23} />} color="var(--warning)" />
        </div>
      </Card>

      <section className="relative overflow-hidden rounded-[26px] border border-[rgba(125,224,71,0.35)] bg-[#07150f] p-5 green-glow">
        <div className="absolute inset-0 bg-gradient-to-r from-[#06120d] via-[#0b361e] to-transparent" />
        <img src={demoImages.chest} alt="" className="absolute bottom-0 right-0 h-full w-[58%] object-cover opacity-70 mix-blend-screen" />
        <div className="relative z-10 grid max-w-[60%] gap-3">
          <p className="font-black text-[var(--primary)]">Treino de hoje</p>
          <h2 className="text-3xl font-black tracking-tight">{data.displayWorkout.name}</h2>
          <p className="flex flex-wrap items-center gap-2 text-[var(--muted)]">
            <Clock3 size={18} className="text-[var(--primary)]" />
            {data.displayWorkout.estimated_duration_minutes || 50} min
            <span>|</span>
            {data.displayWorkout.workout_exercises?.length || 8} exercicios
          </p>
          <Link
            href={data.hasRealWorkout ? `/workouts/${data.displayWorkout.id}/session` : "/workouts/new"}
            className="mt-4 inline-flex h-14 items-center justify-center gap-3 rounded-2xl bg-[var(--primary)] px-5 text-base font-black text-black"
          >
            {data.hasRealWorkout ? "Iniciar treino" : "Criar treino"}
            <span className="grid size-9 place-items-center rounded-full bg-white">
              <Play size={18} fill="currentColor" />
            </span>
          </Link>
        </div>
      </section>

      <section>
        <SectionTitle
          title="Progresso"
          action={
            <Link href="/statistics" className="flex items-center gap-1 text-sm font-black text-[var(--primary)]">
              Ver mais <ChevronRight size={18} />
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-4">
          <Card className="rounded-3xl p-4">
            <div className="mb-5 flex items-center gap-3 text-sm text-[var(--muted)]">
              <TrendingUp className="text-[var(--primary)]" />
              Treinos esta semana
            </div>
            <p className="text-3xl font-black">
              <span className="text-[var(--primary)]">{weeklyDone}</span>/6
            </p>
            <p className="text-sm text-[var(--muted)]">Treinos concluidos</p>
            <div className="mt-4 h-2 rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${Math.min((weeklyDone / 6) * 100, 100)}%` }} />
            </div>
          </Card>
          <Card className="rounded-3xl p-4">
            <div className="mb-5 flex items-center gap-3 text-sm text-[var(--muted)]">
              <Flame className="text-[var(--warning)]" fill="currentColor" />
              Sequencia atual
            </div>
            <p className="text-3xl font-black text-[var(--warning)]">7</p>
            <p className="text-sm text-white">dias consecutivos</p>
            <div className="mt-4 h-2 rounded-full bg-white/10">
              <div className="h-full w-[86%] rounded-full bg-[var(--warning)]" />
            </div>
          </Card>
        </div>
      </section>

      <section>
        <SectionTitle
          title="Proximos treinos"
          action={
            <Link href="/workouts" className="flex items-center gap-1 text-sm font-black text-[var(--primary)]">
              Ver todos <ChevronRight size={18} />
            </Link>
          }
        />
        <div className="grid gap-3">
          {(nextWorkouts.length ? nextWorkouts : fallbackNext).map((workout, index) => {
            const isReal = "id" in workout;
            return (
              <Link
                key={isReal ? workout.id : workout.name}
                href={isReal ? `/workouts/${workout.id}/session` : "/workouts/new"}
                className="glass-card flex items-center gap-4 rounded-3xl p-3"
              >
                <img
                  src={isReal ? [demoImages.back, demoImages.legs, demoImages.shoulders][index % 3] : workout.image}
                  alt=""
                  className="size-20 rounded-2xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-lg font-black">{workout.name}</h3>
                  <p className="mt-1 flex items-center gap-2 text-sm text-[var(--muted)]">
                    <CalendarDays size={16} className="text-[var(--primary)]" />
                    {isReal ? weekDays[workout.days_of_week[0] || 1] : workout.day}
                  </p>
                </div>
                <div className="hidden items-center gap-2 text-sm text-[var(--muted)] sm:flex">
                  <Clock3 size={16} />
                  {isReal ? workout.estimated_duration_minutes : workout.minutes} min
                </div>
                <span className="grid size-10 place-items-center rounded-full border border-white/10">
                  <ChevronRight />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {mainGoal ? (
        <section>
          <SectionTitle
            title="Metas"
            action={
              <Link href="/goals" className="flex items-center gap-1 text-sm font-black text-[var(--primary)]">
                Ver todas <ChevronRight size={18} />
              </Link>
            }
          />
          <Card className="flex items-center gap-5">
            <div className="grid size-20 place-items-center rounded-full border-[7px] border-[var(--primary)] bg-white/5 text-xl font-black">
              {goalProgress}%
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-black">{mainGoal.title}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">Meta atual</p>
              <div className="mt-4 h-2 rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${goalProgress}%` }} />
              </div>
            </div>
            <div className="text-right font-black">
              <span className="text-[var(--primary)]">{mainGoal.current_value}</span> / {mainGoal.target_value} {mainGoal.unit}
            </div>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
