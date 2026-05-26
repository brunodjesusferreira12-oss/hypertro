import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { demoImages, demoProfile, demoWorkout } from "@/lib/demo-data";
import type {
  BodyMeasurement,
  ConnectedAccount,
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
  exercises: Exercise[];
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
  muscleVolume: { name: string; value: number; percent: number; color: string }[];
  frequency: { label: string; days: number[] }[];
  loadEvolution: { date: string; weight: number }[];
  totalVolume: number;
  averageVolume: number;
  selectedExercise: string;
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

export async function getExercises(userId: string): Promise<Exercise[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("exercises")
    .select("*")
    .or(`is_system.eq.true,user_id.eq.${userId}`)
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

export async function getConnectedAccounts(userId: string): Promise<ConnectedAccount[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("connected_accounts")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  return (data as ConnectedAccount[] | null) || [];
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
  const [profile, workouts, goals, sessions, sessionSets, exercises] = await Promise.all([
    ensureProfile(user),
    getWorkouts(user.id),
    getGoals(user.id),
    getRecentSessions(user.id),
    getRecentSessionSets(user.id),
    getExercises(user.id)
  ]);

  return {
    profile,
    workouts,
    displayWorkout: workouts[0] || demoWorkout,
    hasRealWorkout: workouts.length > 0,
    goals,
    sessions,
    sessionSets,
    exercises
  };
}

export async function getStatsData(userId: string): Promise<StatsData> {
  const supabase = await createClient();
  const [{ data: sessionsData }, { data: setsData }] = await Promise.all([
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
      .order("completed_at", { ascending: false })
  ]);

  const sessions = (sessionsData as WorkoutSession[] | null) || [];
  const sets =
    (setsData as
      | Array<WorkoutSessionSet & { exercises?: Pick<Exercise, "name" | "primary_muscle"> | null }>
      | null) || [];

  if (sessions.length === 0 && sets.length === 0) {
    return demoStatsData();
  }

  const totalSeconds = sessions.reduce((sum, session) => sum + (session.duration_seconds || 0), 0);
  const totalVolume = sets.reduce((sum, set) => sum + (set.weight_kg || 0) * (set.reps || 0), 0);
  const uniqueExercises = new Set(sets.map((set) => set.exercise_id)).size;

  const last7 = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return date;
  });

  const weeklyVolume = last7.map((date) => {
    const dayVolume = sets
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

  const muscleMap = new Map<string, number>();
  sets.forEach((set) => {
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
    const label = weekIndex === 0 ? "Semana atual" : weekIndex === 1 ? "Semana anterior" : `${weekIndex + 1} semanas atras`;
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

  const selectedExercise = sets[0]?.exercises?.name || "Exercicio";
  const loadEvolution = sets
    .filter((set) => set.exercises?.name === selectedExercise && set.completed_at)
    .slice(0, 8)
    .reverse()
    .map((set) => ({
      date: new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(set.completed_at || Date.now())),
      weight: set.weight_kg || 0
    }));

  return {
    cards: [
      { label: "kcal", value: estimateKcal(totalSeconds).toLocaleString("pt-BR"), delta: "+12% vs semana anterior", color: "green" },
      { label: "Tempo de treino", value: formatMinutes(totalSeconds), delta: "+8% vs semana anterior", color: "blue" },
      { label: "Treinos", value: String(sessions.length), delta: "+20% vs semana anterior", color: "purple" },
      { label: "Exercicios", value: String(uniqueExercises), delta: "+5% vs semana anterior", color: "orange" }
    ],
    weeklyVolume,
    muscleVolume,
    frequency,
    loadEvolution,
    totalVolume,
    averageVolume: Math.round(totalVolume / Math.max(weeklyVolume.filter((day) => day.volume > 0).length, 1)),
    selectedExercise
  };
}

function demoStatsData(): StatsData {
  const totalVolume = 27800;

  return {
    cards: [
      { label: "kcal", value: "2.870", delta: "+12% vs semana anterior", color: "green" },
      { label: "Tempo de treino", value: "5h 48m", delta: "+8% vs semana anterior", color: "blue" },
      { label: "Treinos", value: "6", delta: "+20% vs semana anterior", color: "purple" },
      { label: "Exercicios", value: "18", delta: "+5% vs semana anterior", color: "orange" }
    ],
    weeklyVolume: [
      { day: "Seg", volume: 3200 },
      { day: "Ter", volume: 4100 },
      { day: "Qua", volume: 3800 },
      { day: "Qui", volume: 4500 },
      { day: "Sex", volume: 3000 },
      { day: "Sab", volume: 5000 },
      { day: "Dom", volume: 4200 }
    ],
    muscleVolume: [
      { name: "Peito", value: 6672, percent: 24, color: "#69d84f" },
      { name: "Costas", value: 6116, percent: 22, color: "#3aa7ff" },
      { name: "Pernas", value: 5560, percent: 20, color: "#9b5cff" },
      { name: "Ombros", value: 3892, percent: 14, color: "#ff902e" },
      { name: "Biceps", value: 2780, percent: 10, color: "#38c6c6" },
      { name: "Triceps", value: 2780, percent: 10, color: "#ff5ea8" }
    ],
    frequency: [
      { label: "Semana atual", days: [0, 0, 1, 0, 1, 1, 1] },
      { label: "Semana anterior", days: [0, 1, 1, 0, 0, 0, 0] },
      { label: "2 semanas atras", days: [1, 0, 0, 1, 1, 1, 0] },
      { label: "3 semanas atras", days: [0, 0, 0, 0, 0, 0, 1] }
    ],
    loadEvolution: [
      { date: "22 abr", weight: 70 },
      { date: "29 abr", weight: 75 },
      { date: "6 mai", weight: 80 },
      { date: "13 mai", weight: 85 },
      { date: "20 mai", weight: 90 }
    ],
    totalVolume,
    averageVolume: 3971,
    selectedExercise: "Supino reto com barra"
  };
}

export { demoImages };
