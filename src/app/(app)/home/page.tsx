import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, ChevronRight, Clock3, Dumbbell, Flame, Play, Target, TrendingUp } from "lucide-react";
import { NotificationButton } from "@/components/layout/notification-button";
import { SideMenu } from "@/components/layout/side-menu";
import { Card, Metric, SectionTitle } from "@/components/ui";
import { demoImages, getAuthenticatedUser, getHomeData, getUserSettings } from "@/lib/data";
import { estimateKcal, getGoalProgress, weekDays } from "@/lib/utils";

function localDayKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getCurrentStreak(sessions: { started_at: string }[]) {
  const trainedDays = new Set(sessions.map((session) => localDayKey(new Date(session.started_at))));
  let streak = 0;
  const cursor = new Date();

  while (trainedDays.has(localDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function startOfLocalWeek(date: Date, weekStartsOn: number) {
  const localDate = new Date(`${localDayKey(date)}T00:00:00`);
  const day = localDate.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  localDate.setDate(localDate.getDate() - diff);
  return localDayKey(localDate);
}

export default async function HomePage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const [data, settings] = await Promise.all([getHomeData(user), getUserSettings(user.id)]);
  const firstName = data.profile.full_name?.split(" ")[0] || "Atleta";
  const today = new Date();
  const todayKey = localDayKey(today);
  const weekStartKey = startOfLocalWeek(today, settings.week_starts_on);
  const todaySessions = data.sessions.filter((session) => localDayKey(new Date(session.started_at)) === todayKey);
  const todaySessionIds = new Set(todaySessions.map((session) => session.id));
  const todaySets = data.sessionSets.filter((set) => todaySessionIds.has(set.session_id));
  const todaySeconds = todaySessions.reduce((sum, session) => sum + (session.duration_seconds || 0), 0);
  const todayMinutes = Math.round(todaySeconds / 60);
  const kcal = estimateKcal(todaySeconds, data.profile.current_weight_kg || 75);
  const exercisesDone = new Set(todaySets.map((set) => set.exercise_id)).size;
  const completedGoals = data.goals.filter((goal) => goal.status === "completed").length;
  const totalGoals = data.goals.length;
  const weeklyTarget = 6;
  const weeklyDone = data.sessions.filter((session) => {
    const sessionKey = localDayKey(new Date(session.started_at));
    return sessionKey >= weekStartKey && sessionKey <= todayKey;
  }).length;
  const streak = getCurrentStreak(data.sessions);
  const mainGoal = data.goals[0];
  const goalProgress = mainGoal ? getGoalProgress(mainGoal.start_value, mainGoal.current_value, mainGoal.target_value) : 0;

  const nextWorkouts = data.workouts.slice(data.hasRealWorkout ? 1 : 0, data.hasRealWorkout ? 4 : 3);

  return (
    <div className="grid gap-4">
      <header className="flex items-center justify-between gap-3">
        <SideMenu
          profileName={data.profile.full_name || firstName}
          email={user.email || ""}
          avatarUrl={data.profile.avatar_url || demoImages.avatar}
        />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[1.35rem] font-black leading-tight tracking-tight">Bom dia, {firstName}!</h1>
          <p className="text-sm text-[var(--muted)]">Foque hoje, colha amanhã.</p>
        </div>
        <NotificationButton />
        <img
          src={data.profile.avatar_url || demoImages.avatar}
          alt={data.profile.full_name || "Perfil"}
          loading="eager"
          decoding="async"
          className="size-11 rounded-xl object-cover"
        />
      </header>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="text-[var(--primary)]" size={20} />
            <h2 className="text-base font-black">Resumo de hoje</h2>
          </div>
          <Link href="/statistics" className="flex items-center gap-1 text-sm font-black text-[var(--primary)]">
            Ver semana <ChevronRight size={18} />
          </Link>
        </div>
        <div className="grid grid-cols-4 gap-2">
          <Metric label="kcal queimadas" value={String(kcal)} icon={<Flame size={20} fill="currentColor" />} />
          <Metric label="min de treino" value={String(todayMinutes)} icon={<Clock3 size={20} />} color="var(--info)" />
          <Metric label="exercícios" value={String(exercisesDone)} icon={<Dumbbell size={20} />} color="var(--purple)" />
          <Metric label="metas concluídas" value={`${completedGoals}/${totalGoals}`} icon={<Target size={20} />} color="var(--warning)" />
        </div>
      </Card>

      <section className="relative overflow-hidden rounded-[22px] border border-[rgba(125,224,71,0.35)] bg-[#07150f] p-4 green-glow">
        <div className="absolute inset-0 bg-gradient-to-r from-[#06120d] via-[#0b361e] to-transparent" />
        <img
          src={demoImages.chest}
          alt=""
          loading="eager"
          decoding="async"
          className="absolute bottom-0 right-0 h-full w-[58%] object-cover opacity-70 mix-blend-screen"
        />
        <div className="relative z-10 grid max-w-[62%] gap-2.5">
          <p className="text-sm font-black text-[var(--primary)]">Treino de hoje</p>
          <h2 className="text-[1.45rem] font-black leading-tight tracking-tight">{data.displayWorkout.name}</h2>
          <p className="flex flex-wrap items-center gap-1.5 text-sm text-[var(--muted)]">
            <Clock3 size={16} className="text-[var(--primary)]" />
            {data.displayWorkout.estimated_duration_minutes || 0} min
            <span>|</span>
            {data.displayWorkout.workout_exercises?.length || 0} exercícios
          </p>
          <Link
            href={data.hasRealWorkout ? `/workouts/${data.displayWorkout.id}/session` : "/workouts/new"}
            className="mt-2 inline-flex h-11 items-center justify-center gap-2.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-black text-black"
          >
            {data.hasRealWorkout ? "Iniciar treino" : "Criar treino"}
            <span className="grid size-7 place-items-center rounded-full bg-white">
              <Play size={15} fill="currentColor" />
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
        <div className="grid grid-cols-2 gap-3">
          <Card className="rounded-[20px] p-3.5">
            <div className="mb-3 flex items-center gap-2 text-xs text-[var(--muted)]">
              <TrendingUp className="text-[var(--primary)]" size={17} />
              Treinos nesta semana
            </div>
            <p className="text-2xl font-black">
              <span className="text-[var(--primary)]">{weeklyDone}</span>/{weeklyTarget}
            </p>
            <p className="text-xs text-[var(--muted)]">Treinos concluídos</p>
            <div className="mt-3 h-1.5 rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${Math.min((weeklyDone / weeklyTarget) * 100, 100)}%` }} />
            </div>
          </Card>
          <Card className="rounded-[20px] p-3.5">
            <div className="mb-3 flex items-center gap-2 text-xs text-[var(--muted)]">
              <Flame className="text-[var(--warning)]" size={17} fill="currentColor" />
              Sequência atual
            </div>
            <p className="text-2xl font-black text-[var(--warning)]">{streak}</p>
            <p className="text-xs text-white">dias consecutivos</p>
            <div className="mt-3 h-1.5 rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[var(--warning)]" style={{ width: `${Math.min((streak / 7) * 100, 100)}%` }} />
            </div>
          </Card>
        </div>
      </section>

      <section>
        <SectionTitle
          title="Próximos treinos"
          action={
            <Link href="/workouts" className="flex items-center gap-1 text-sm font-black text-[var(--primary)]">
              Ver todos <ChevronRight size={18} />
            </Link>
          }
        />
        {nextWorkouts.length ? (
          <div className="grid gap-2.5">
            {nextWorkouts.map((workout, index) => {
              return (
                <Link
                  key={workout.id}
                  href={`/workouts/${workout.id}/session`}
                  className="glass-card flex items-center gap-3 rounded-[20px] p-2.5"
                >
                  <img
                    src={[demoImages.back, demoImages.legs, demoImages.shoulders][index % 3]}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="size-16 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-black">{workout.name}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--muted)]">
                      <CalendarDays size={14} className="text-[var(--primary)]" />
                      {weekDays[workout.days_of_week[0] || 1]}
                    </p>
                  </div>
                  <div className="hidden items-center gap-2 text-sm text-[var(--muted)] sm:flex">
                    <Clock3 size={16} />
                    {workout.estimated_duration_minutes || 0} min
                  </div>
                  <span className="grid size-8 place-items-center rounded-full border border-white/10">
                    <ChevronRight size={18} />
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <Card className="rounded-[20px] p-4">
            <h3 className="text-base font-black">Nenhum próximo treino</h3>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">Crie sua primeira rotina para ver os próximos treinos aqui.</p>
            <Link href="/workouts/new" className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-black text-black">
              Criar treino
            </Link>
          </Card>
        )}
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
          <Card className="flex items-center gap-3.5">
            <div className="grid size-16 place-items-center rounded-full border-[6px] border-[var(--primary)] bg-white/5 text-base font-black">
              {goalProgress}%
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-black">{mainGoal.title}</h3>
              <p className="mt-1 text-xs text-[var(--muted)]">Meta atual</p>
              <div className="mt-3 h-1.5 rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${goalProgress}%` }} />
              </div>
            </div>
            <div className="text-right text-sm font-black">
              <span className="text-[var(--primary)]">{mainGoal.current_value}</span> / {mainGoal.target_value} {mainGoal.unit}
            </div>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
