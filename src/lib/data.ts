import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { demoImages, demoProfile, demoWorkout } from "@/lib/demo-data";
import type {
  BodyMeasurement,
  ConnectedAccountSummary,
  Exercise,
  Goal,
  Profile,
  UserSettings,
  Workout,
  WorkoutSession,
  WorkoutSessionSet
} from "@/lib/types";
import { estimateKcal, formatMinutes, weekDays } from "@/lib/utils";

export type HomeData = {
  profile: Profile;
  workouts: Workout[];
  displayWorkout: Workout;
  hasRealWorkout: boolean;
  goals: Goal[];
  sessions: WorkoutSession[];
  sessionSets: WorkoutSessionSet[];
};

export type StatCard = {
  label: string;
  value: string;
  delta: string;
  color: "green" | "blue" | "purple" | "orange";
};

export type StatsData = {
  cards: StatCard[];
  weeklyVolume: { day: string; volume: number }[];
  weeklyTraining: { day: string; workouts: number; minutes: number; volume: number }[];
  muscleVolume: { name: string; value: number; percent: number; color: string }[];
  frequency: { label: string; days: number[] }[];
  loadEvolution: { date: string; weight: number }[];
  totalVolume: number;
  averageVolume: number;
  selectedExercise: string;
  body: {
    currentWeightKg: number | null;
    initialWeightKg: number | null;
    desiredWeightKg: number | null;
    heightCm: number | null;
    bmi: number | null;
    weightEvolutionKg: number | null;
    bodyFatPercent: number | null;
    muscleMassKg: number | null;
    neckCm: number | null;
    chestCm: number | null;
    waistCm: number | null;
    hipsCm: number | null;
    armCm: number | null;
    thighCm: number | null;
    calfCm: number | null;
    goalTitle: string | null;
    latestMeasurementDate: string | null;
    measurements: { date: string; weight: number | null; bodyFat: number | null; muscleMass: number | null }[];
  };
};

export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  return user;
}

export async function ensureProfile(user: User): Promise<Profile> {
  const supabase = await createClient();
  const fallback = demoProfile(user.id, user.email);

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (data) return data as Profile;

  const fullName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Atleta Hypertro";

  const { data: created } = await supabase
    .from("profiles")
    .insert({
      user_id: user.id,
      full_name: fullName,
      avatar_url: null,
      height_cm: 178,
      current_weight_kg: 78,
      initial_weight_kg: 78,
      desired_weight_kg: 82,
      main_goal: "Ganhar massa muscular"
    })
    .select("*")
    .single();

  return (created as Profile | null) || fallback;
}

export function needsOnboarding(profile: Profile | null) {
  if (!profile) return false;
  if (!Object.prototype.hasOwnProperty.call(profile, "onboarding_completed_at")) return false;
  return !profile.onboarding_completed_at;
}

export async function getExercises(userId: string): Promise<Exercise[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("exercises")
    .select("*")
    .or(`is_system.eq.true,user_id.eq.${userId}`)
    .is("archived_at", null)
    .order("is_system", { ascending: false })
    .order("primary_muscle", { ascending: true })
    .order("name", { ascending: true });

  return (data as Exercise[] | null) || [];
}

export async function getExerciseById(userId: string, id: string): Promise<Exercise | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("exercises")
    .select("*")
    .eq("user_id", userId)
    .eq("is_system", false)
    .eq("id", id)
    .maybeSingle();

  return (data as Exercise | null) || null;
}

export async function getWorkouts(userId: string): Promise<Workout[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("workouts")
    .select("*, workout_exercises(*, exercises(*))")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  const workouts = ((data as Workout[] | null) || []).map((workout) => ({
    ...workout,
    workout_exercises: [...(workout.workout_exercises || [])].sort((a, b) => a.position - b.position)
  }));

  return workouts;
}

async function getHomeWorkouts(userId: string): Promise<Workout[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("workouts")
    .select("id,user_id,name,objective,muscle_groups,estimated_duration_minutes,days_of_week,notes,created_at,updated_at,workout_exercises(id,position)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(4);

  return ((data as Workout[] | null) || []).map((workout) => ({
    ...workout,
    workout_exercises: [...(workout.workout_exercises || [])].sort((a, b) => a.position - b.position)
  }));
}

export async function getWorkoutById(userId: string, id: string): Promise<Workout | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("workouts")
    .select("*, workout_exercises(*, exercises(*))")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();

  if (!data) return null;

  const workout = data as Workout;

  return {
    ...workout,
    workout_exercises: [...(workout.workout_exercises || [])].sort((a, b) => a.position - b.position)
  };
}

export async function getGoals(userId: string): Promise<Goal[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("goals")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  return (data as Goal[] | null) || [];
}

export async function getGoalById(userId: string, id: string): Promise<Goal | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("goals")
    .select("*")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();

  return (data as Goal | null) || null;
}

export async function getBodyMeasurements(userId: string): Promise<BodyMeasurement[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("body_measurements")
    .select("*")
    .eq("user_id", userId)
    .order("measured_at", { ascending: false });

  return (data as BodyMeasurement[] | null) || [];
}

export async function getUserSettings(userId: string): Promise<UserSettings> {
  const supabase = await createClient();
  const fallback: UserSettings = {
    id: "settings-demo",
    user_id: userId,
    weight_unit: "kg",
    length_unit: "cm",
    theme: "dark",
    reminders_enabled: true,
    notifications_enabled: true,
    week_starts_on: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const { data } = await supabase
    .from("user_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (data) return data as UserSettings;

  const { data: created } = await supabase
    .from("user_settings")
    .insert({ user_id: userId })
    .select("*")
    .single();

  return (created as UserSettings | null) || fallback;
}

export async function getConnectedAccounts(userId: string): Promise<ConnectedAccountSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("connected_accounts")
    .select("provider, display_name, avatar_url, scopes")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  return (data as ConnectedAccountSummary[] | null) || [];
}

export async function getRecentSessions(userId: string, limit = 30): Promise<WorkoutSession[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("workout_sessions")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "completed")
    .order("started_at", { ascending: false })
    .limit(limit);

  return (data as WorkoutSession[] | null) || [];
}

export async function getRecentSessionSets(userId: string, limit = 500): Promise<WorkoutSessionSet[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("workout_session_sets")
    .select("*")
    .eq("user_id", userId)
    .order("completed_at", { ascending: false })
    .limit(limit);

  return (data as WorkoutSessionSet[] | null) || [];
}

export async function getHomeData(user: User): Promise<HomeData> {
  const [profile, workouts, goals, sessions, sessionSets] = await Promise.all([
    ensureProfile(user),
    getHomeWorkouts(user.id),
    getGoals(user.id),
    getRecentSessions(user.id),
    getRecentSessionSets(user.id, 250)
  ]);

  return {
    profile,
    workouts,
    displayWorkout: workouts[0] || demoWorkout,
    hasRealWorkout: workouts.length > 0,
    goals,
    sessions,
    sessionSets
  };
}

export async function getStatsData(userId: string): Promise<StatsData> {
  const supabase = await createClient();
  const [{ data: sessionsData }, { data: setsData }, { data: profileData }, { data: measurementsData }, { data: goalsData }] = await Promise.all([
    supabase
      .from("workout_sessions")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("started_at", { ascending: false }),
    supabase
      .from("workout_session_sets")
      .select("*, exercises(name, primary_muscle)")
      .eq("user_id", userId)
      .order("completed_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("body_measurements")
      .select("*")
      .eq("user_id", userId)
      .order("measured_at", { ascending: true }),
    supabase
      .from("goals")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
  ]);

  const sessions = (sessionsData as WorkoutSession[] | null) || [];
  const sets =
    (setsData as
      | Array<WorkoutSessionSet & { exercises?: Pick<Exercise, "name" | "primary_muscle"> | null }>
      | null) || [];
  const profile = (profileData as Profile | null) || null;
  const measurements = (measurementsData as BodyMeasurement[] | null) || [];
  const latestMeasurement = measurements.at(-1) || null;
  const mainGoal = ((goalsData as Goal[] | null) || [])[0] || null;

  const periodStart = startOfDay(addDays(new Date(), -6));
  const previousStart = startOfDay(addDays(new Date(), -13));
  const periodSessions = sessions.filter((session) => new Date(session.started_at) >= periodStart);
  const previousSessions = sessions.filter((session) => {
    const started = new Date(session.started_at);
    return started >= previousStart && started < periodStart;
  });
  const periodSets = sets.filter((set) => set.completed_at && new Date(set.completed_at) >= periodStart);
  const previousSets = sets.filter((set) => {
    if (!set.completed_at) return false;
    const completed = new Date(set.completed_at);
    return completed >= previousStart && completed < periodStart;
  });

  const totalSeconds = periodSessions.reduce((sum, session) => sum + (session.duration_seconds || 0), 0);
  const previousSeconds = previousSessions.reduce((sum, session) => sum + (session.duration_seconds || 0), 0);
  const totalVolume = periodSets.reduce((sum, set) => sum + (set.weight_kg || 0) * (set.reps || 0), 0);
  const previousVolume = previousSets.reduce((sum, set) => sum + (set.weight_kg || 0) * (set.reps || 0), 0);
  const uniqueExercises = new Set(periodSets.map((set) => set.exercise_id)).size;
  const previousUniqueExercises = new Set(previousSets.map((set) => set.exercise_id)).size;

  const last7 = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return startOfDay(date);
  });

  const weeklyVolume = last7.map((date) => {
    const dayVolume = periodSets
      .filter((set) => {
        if (!set.completed_at) return false;
        const completed = new Date(set.completed_at);
        return completed.toDateString() === date.toDateString();
      })
      .reduce((sum, set) => sum + (set.weight_kg || 0) * (set.reps || 0), 0);

    return {
      day: weekDays[date.getDay()],
      volume: dayVolume
    };
  });

  const weeklyTraining = last7.map((date) => {
    const daySessions = periodSessions.filter((session) => new Date(session.started_at).toDateString() === date.toDateString());
    const daySets = periodSets.filter((set) => set.completed_at && new Date(set.completed_at).toDateString() === date.toDateString());

    return {
      day: weekDays[date.getDay()],
      workouts: daySessions.length,
      minutes: Math.round(daySessions.reduce((sum, session) => sum + (session.duration_seconds || 0), 0) / 60),
      volume: daySets.reduce((sum, set) => sum + (set.weight_kg || 0) * (set.reps || 0), 0)
    };
  });

  const muscleMap = new Map<string, number>();
  periodSets.forEach((set) => {
    const muscle = set.exercises?.primary_muscle || "Outros";
    muscleMap.set(muscle, (muscleMap.get(muscle) || 0) + (set.weight_kg || 0) * (set.reps || 0));
  });

  const colors = ["#69d84f", "#3aa7ff", "#9b5cff", "#ff902e", "#38c6c6", "#ff5ea8"];
  const muscleVolume = Array.from(muscleMap.entries()).map(([name, value], index) => ({
    name,
    value,
    percent: totalVolume > 0 ? Math.round((value / totalVolume) * 100) : 0,
    color: colors[index % colors.length]
  }));

  const frequency = Array.from({ length: 4 }, (_, weekIndex) => {
    const label = weekIndex === 0 ? "Semana atual" : weekIndex === 1 ? "Semana anterior" : `${weekIndex + 1} semanas atrás`;
    return {
      label,
      days: Array.from({ length: 7 }, (_, dayIndex) => {
        const date = new Date();
        date.setDate(date.getDate() - dayIndex - weekIndex * 7);
        const trained = sessions.some((session) => new Date(session.started_at).toDateString() === date.toDateString());
        return trained ? 1 : 0;
      }).reverse()
    };
  });

  const selectedExercise = sets[0]?.exercises?.name || "Exercício";
  const loadEvolution = sets
    .filter((set) => set.exercises?.name === selectedExercise && set.completed_at)
    .slice(0, 8)
    .reverse()
    .map((set) => ({
      date: new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(set.completed_at || Date.now())),
      weight: set.weight_kg || 0
    }));
  const currentWeightKg = latestMeasurement?.weight_kg ?? profile?.current_weight_kg ?? null;
  const initialWeightKg = profile?.initial_weight_kg ?? measurements[0]?.weight_kg ?? null;
  const heightCm = profile?.height_cm ?? null;
  const bmi = currentWeightKg && heightCm ? Number((currentWeightKg / Math.pow(heightCm / 100, 2)).toFixed(1)) : null;
  const weightEvolutionKg =
    currentWeightKg !== null && initialWeightKg !== null ? Number((currentWeightKg - initialWeightKg).toFixed(1)) : null;
  const currentKcal = estimateKcal(totalSeconds, currentWeightKg || profile?.current_weight_kg || 75);
  const previousKcal = estimateKcal(previousSeconds, currentWeightKg || profile?.current_weight_kg || 75);

  return {
    cards: [
      { label: "kcal", value: currentKcal.toLocaleString("pt-BR"), delta: formatDelta(currentKcal, previousKcal), color: "green" },
      { label: "Tempo de treino", value: formatMinutes(totalSeconds), delta: formatDelta(totalSeconds, previousSeconds), color: "blue" },
      { label: "Treinos", value: String(periodSessions.length), delta: formatDelta(periodSessions.length, previousSessions.length), color: "purple" },
      { label: "Exercícios", value: String(uniqueExercises), delta: formatDelta(uniqueExercises, previousUniqueExercises), color: "orange" }
    ],
    weeklyVolume,
    weeklyTraining,
    muscleVolume,
    frequency,
    loadEvolution,
    totalVolume,
    averageVolume: Math.round(totalVolume / Math.max(weeklyVolume.filter((day) => day.volume > 0).length, 1)),
    selectedExercise,
    body: {
      currentWeightKg,
      initialWeightKg,
      desiredWeightKg: profile?.desired_weight_kg ?? null,
      heightCm,
      bmi,
      weightEvolutionKg,
      bodyFatPercent: latestMeasurement?.body_fat_percent ?? null,
      muscleMassKg: latestMeasurement?.muscle_mass_kg ?? null,
      neckCm: latestMeasurement?.neck_cm ?? null,
      chestCm: latestMeasurement?.chest_cm ?? null,
      waistCm: latestMeasurement?.waist_cm ?? null,
      hipsCm: latestMeasurement?.hips_cm ?? null,
      armCm: latestMeasurement?.arm_cm ?? null,
      thighCm: latestMeasurement?.thigh_cm ?? null,
      calfCm: latestMeasurement?.calf_cm ?? null,
      goalTitle: mainGoal?.title || profile?.main_goal || null,
      latestMeasurementDate: latestMeasurement?.measured_at ?? null,
      measurements: measurements.slice(-8).map((measurement) => ({
        date: new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(measurement.measured_at)),
        weight: measurement.weight_kg,
        bodyFat: measurement.body_fat_percent,
        muscleMass: measurement.muscle_mass_kg
      }))
    }
  };
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function formatDelta(current: number, previous: number) {
  if (current === 0 && previous === 0) return "0% vs período anterior";
  if (previous === 0) return "+100% vs período anterior";

  const percent = Math.round(((current - previous) / previous) * 100);
  return `${percent >= 0 ? "+" : ""}${percent}% vs período anterior`;
}

export { demoImages };
