"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  bodyMeasurementSchema,
  completeWorkoutSessionSchema,
  exerciseSchema,
  goalSchema,
  profileSchema,
  settingsSchema,
  workoutSchema,
  type BodyMeasurementInput,
  type CompleteWorkoutSessionInput,
  type ExerciseInput,
  type GoalInput,
  type ProfileInput,
  type SettingsInput,
  type WorkoutInput
} from "@/lib/schemas";
import { exportWorkoutSessionToStrava, type StravaExportResult } from "@/lib/strava";
import { splitTextList } from "@/lib/utils";

export type ActionResult = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

function zodFailure(error: z.ZodError): ActionResult {
  return {
    ok: false,
    message: "Revise os campos destacados.",
    fieldErrors: error.flatten().fieldErrors
  };
}

async function getSessionContext() {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, user: null, error: { ok: false, message: "Sessao expirada. Entre novamente." } satisfies ActionResult };
  }

  return { supabase, user, error: null };
}

async function ensureAccessibleExerciseIds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  exerciseIds: string[]
) {
  const uniqueIds = Array.from(new Set(exerciseIds));
  const { data, error } = await supabase
    .from("exercises")
    .select("id")
    .in("id", uniqueIds)
    .or(`is_system.eq.true,user_id.eq.${userId}`);

  if (error) {
    return { ok: false, message: error.message, ids: [] as string[] };
  }

  const accessibleIds = new Set((data || []).map((row) => row.id as string));
  const allAllowed = uniqueIds.every((id) => accessibleIds.has(id));

  return {
    ok: allAllowed,
    message: allAllowed ? "" : "Um ou mais exercícios selecionados não estão disponíveis para este usuário.",
    ids: uniqueIds
  };
}

export async function createExerciseAction(input: ExerciseInput): Promise<ActionResult> {
  const parsed = exerciseSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const values = parsed.data;
  const { error: insertError } = await supabase.from("exercises").insert({
    user_id: user.id,
    is_system: false,
    name: values.name,
    primary_muscle: values.primary_muscle,
    secondary_muscles: splitTextList(values.secondary_muscles),
    equipment: values.equipment,
    exercise_type: values.exercise_type,
    level: values.level,
    mechanics: values.mechanics,
    description: values.description || null,
    image_url: values.image_url || null,
    video_url: values.video_url || null,
    tips: splitTextList(values.tips),
    default_sets: 4,
    default_reps_min: 8,
    default_reps_max: 12,
    default_weight_kg: 0,
    default_rest_seconds: 90
  });

  if (insertError) {
    return { ok: false, message: insertError.message };
  }

  revalidatePath("/exercises");
  revalidatePath("/home");

  return { ok: true, message: "Exercicio cadastrado com sucesso." };
}

export async function updateExerciseAction(id: string, input: ExerciseInput): Promise<ActionResult> {
  const parsed = exerciseSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const values = parsed.data;
  const { error: updateError } = await supabase
    .from("exercises")
    .update({
      name: values.name,
      primary_muscle: values.primary_muscle,
      secondary_muscles: splitTextList(values.secondary_muscles),
      equipment: values.equipment,
      exercise_type: values.exercise_type,
      level: values.level,
      mechanics: values.mechanics,
      description: values.description || null,
      image_url: values.image_url || null,
      video_url: values.video_url || null,
      tips: splitTextList(values.tips)
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("is_system", false);

  if (updateError) {
    return { ok: false, message: updateError.message };
  }

  revalidatePath("/exercises");
  revalidatePath(`/exercises/${id}/edit`);
  revalidatePath("/home");

  return { ok: true, message: "Exercicio atualizado." };
}

export async function deleteExerciseAction(id: string): Promise<ActionResult> {
  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const { error: deleteError } = await supabase
    .from("exercises")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("is_system", false);

  if (deleteError) {
    return { ok: false, message: deleteError.message };
  }

  revalidatePath("/exercises");
  return { ok: true, message: "Exercicio excluido." };
}

export async function createWorkoutAction(input: WorkoutInput): Promise<ActionResult> {
  const parsed = workoutSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const values = parsed.data;
  const accessible = await ensureAccessibleExerciseIds(supabase, user.id, values.exercise_ids);
  if (!accessible.ok) return { ok: false, message: accessible.message };

  const { data: workout, error: workoutError } = await supabase
    .from("workouts")
    .insert({
      user_id: user.id,
      name: values.name,
      objective: values.objective || null,
      muscle_groups: splitTextList(values.muscle_groups),
      estimated_duration_minutes: values.estimated_duration_minutes,
      days_of_week: values.days_of_week,
      notes: values.notes || null
    })
    .select("id")
    .single();

  if (workoutError || !workout) {
    return { ok: false, message: workoutError?.message || "Nao foi possivel criar o treino." };
  }

  const rows = accessible.ids.map((exerciseId, index) => ({
    user_id: user.id,
    workout_id: workout.id as string,
    exercise_id: exerciseId,
    position: index + 1,
    sets: values.sets,
    target_reps_min: values.target_reps_min,
    target_reps_max: values.target_reps_max,
    target_weight_kg: null,
    rest_seconds: values.rest_seconds,
    notes: null
  }));

  const { error: exercisesError } = await supabase.from("workout_exercises").insert(rows);

  if (exercisesError) {
    return { ok: false, message: exercisesError.message };
  }

  revalidatePath("/workouts");
  revalidatePath("/home");

  return { ok: true, message: "Treino criado com sucesso." };
}

export async function deleteWorkoutAction(id: string): Promise<ActionResult> {
  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const { error: deleteError } = await supabase.from("workouts").delete().eq("id", id).eq("user_id", user.id);

  if (deleteError) {
    return { ok: false, message: deleteError.message };
  }

  revalidatePath("/workouts");
  revalidatePath("/home");
  return { ok: true, message: "Treino excluido." };
}

export async function updateWorkoutAction(id: string, input: WorkoutInput): Promise<ActionResult> {
  const parsed = workoutSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const values = parsed.data;
  const accessible = await ensureAccessibleExerciseIds(supabase, user.id, values.exercise_ids);
  if (!accessible.ok) return { ok: false, message: accessible.message };

  const { error: workoutError } = await supabase
    .from("workouts")
    .update({
      name: values.name,
      objective: values.objective || null,
      muscle_groups: splitTextList(values.muscle_groups),
      estimated_duration_minutes: values.estimated_duration_minutes,
      days_of_week: values.days_of_week,
      notes: values.notes || null
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (workoutError) return { ok: false, message: workoutError.message };

  const { error: deleteError } = await supabase
    .from("workout_exercises")
    .delete()
    .eq("workout_id", id)
    .eq("user_id", user.id);

  if (deleteError) return { ok: false, message: deleteError.message };

  const rows = accessible.ids.map((exerciseId, index) => ({
    user_id: user.id,
    workout_id: id,
    exercise_id: exerciseId,
    position: index + 1,
    sets: values.sets,
    target_reps_min: values.target_reps_min,
    target_reps_max: values.target_reps_max,
    target_weight_kg: null,
    rest_seconds: values.rest_seconds,
    notes: null
  }));

  const { error: exercisesError } = await supabase.from("workout_exercises").insert(rows);

  if (exercisesError) return { ok: false, message: exercisesError.message };

  revalidatePath("/workouts");
  revalidatePath(`/workouts/${id}/edit`);
  revalidatePath("/home");
  return { ok: true, message: "Treino atualizado." };
}

export async function createGoalAction(input: GoalInput): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const values = parsed.data;
  const { error: insertError } = await supabase.from("goals").insert({
    user_id: user.id,
    title: values.title,
    goal_type: values.goal_type,
    target_value: values.target_value,
    current_value: values.current_value,
    start_value: values.start_value,
    unit: values.unit,
    due_date: values.due_date || null,
    status: values.status
  });

  if (insertError) return { ok: false, message: insertError.message };

  revalidatePath("/goals");
  revalidatePath("/home");
  revalidatePath("/profile");
  return { ok: true, message: "Meta criada." };
}

export async function deleteGoalAction(id: string): Promise<ActionResult> {
  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const { error: deleteError } = await supabase.from("goals").delete().eq("id", id).eq("user_id", user.id);

  if (deleteError) return { ok: false, message: deleteError.message };

  revalidatePath("/goals");
  revalidatePath("/home");
  return { ok: true, message: "Meta excluida." };
}

export async function updateGoalAction(id: string, input: GoalInput): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const values = parsed.data;
  const { error: updateError } = await supabase
    .from("goals")
    .update({
      title: values.title,
      goal_type: values.goal_type,
      target_value: values.target_value,
      current_value: values.current_value,
      start_value: values.start_value,
      unit: values.unit,
      due_date: values.due_date || null,
      status: values.status
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (updateError) return { ok: false, message: updateError.message };

  revalidatePath("/goals");
  revalidatePath(`/goals/${id}/edit`);
  revalidatePath("/home");
  return { ok: true, message: "Meta atualizada." };
}

export async function updateProfileAction(input: ProfileInput): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const values = parsed.data;
  const { error: updateError } = await supabase
    .from("profiles")
    .upsert(
      {
        user_id: user.id,
        full_name: values.full_name,
        avatar_url: values.avatar_url || null,
        height_cm: values.height_cm,
        current_weight_kg: values.current_weight_kg,
        initial_weight_kg: values.initial_weight_kg,
        desired_weight_kg: values.desired_weight_kg,
        main_goal: values.main_goal
      },
      { onConflict: "user_id" }
    );

  if (updateError) return { ok: false, message: updateError.message };

  revalidatePath("/profile");
  revalidatePath("/home");
  return { ok: true, message: "Perfil atualizado." };
}

export async function updateSettingsAction(input: SettingsInput): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const { error: updateError } = await supabase
    .from("user_settings")
    .upsert(
      {
        user_id: user.id,
        ...parsed.data
      },
      { onConflict: "user_id" }
    );

  if (updateError) return { ok: false, message: updateError.message };

  revalidatePath("/profile");
  return { ok: true, message: "Preferencias salvas." };
}

export async function disconnectConnectedAccountAction(provider: "strava"): Promise<ActionResult> {
  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const { error: deleteError } = await supabase
    .from("connected_accounts")
    .delete()
    .eq("user_id", user.id)
    .eq("provider", provider);

  if (deleteError) return { ok: false, message: deleteError.message };

  revalidatePath("/profile");
  return { ok: true, message: "Conexao removida." };
}

export async function addBodyMeasurementAction(input: BodyMeasurementInput): Promise<ActionResult> {
  const parsed = bodyMeasurementSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const { error: insertError } = await supabase.from("body_measurements").insert({
    user_id: user.id,
    ...parsed.data,
    body_fat_percent: parsed.data.body_fat_percent || null,
    muscle_mass_kg: parsed.data.muscle_mass_kg || null,
    chest_cm: parsed.data.chest_cm || null,
    waist_cm: parsed.data.waist_cm || null,
    hips_cm: parsed.data.hips_cm || null,
    arm_cm: parsed.data.arm_cm || null,
    thigh_cm: parsed.data.thigh_cm || null,
    notes: parsed.data.notes || null
  });

  if (insertError) return { ok: false, message: insertError.message };

  await supabase
    .from("profiles")
    .update({ current_weight_kg: parsed.data.weight_kg })
    .eq("user_id", user.id);

  revalidatePath("/profile");
  revalidatePath("/statistics");
  return { ok: true, message: "Registro corporal salvo." };
}

export async function completeWorkoutSessionAction(input: CompleteWorkoutSessionInput): Promise<ActionResult> {
  const parsed = completeWorkoutSessionSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const values = parsed.data;
  const { data: session, error: sessionError } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: user.id,
      workout_id: values.workout_id,
      started_at: values.started_at,
      ended_at: values.ended_at,
      duration_seconds: values.duration_seconds,
      status: "completed"
    })
    .select("id")
    .single();

  if (sessionError || !session) {
    return { ok: false, message: sessionError?.message || "Nao foi possivel finalizar o treino." };
  }

  const rows = values.sets.map((set) => ({
    user_id: user.id,
    session_id: session.id as string,
    workout_exercise_id: set.workout_exercise_id,
    exercise_id: set.exercise_id,
    set_number: set.set_number,
    set_type: set.set_type,
    weight_kg: set.weight_kg,
    reps: set.reps,
    rest_seconds: set.rest_seconds,
    completed_at: new Date().toISOString()
  }));

  const { error: setsError } = await supabase.from("workout_session_sets").insert(rows);

  if (setsError) return { ok: false, message: setsError.message };

  const stravaResult = await exportWorkoutSessionToStrava({
    supabase,
    userId: user.id,
    sessionId: session.id as string,
    workoutId: values.workout_id,
    startedAt: values.started_at,
    durationSeconds: values.duration_seconds,
    sets: values.sets
  });

  revalidatePath("/home");
  revalidatePath("/statistics");
  revalidatePath("/workouts");
  revalidatePath("/profile");
  return { ok: true, message: getWorkoutCompletionMessage(stravaResult) };
}

function getWorkoutCompletionMessage(stravaResult: StravaExportResult) {
  if (stravaResult.status === "exported") {
    return "Treino finalizado, historico salvo e enviado ao Strava.";
  }

  if (stravaResult.status === "skipped" && stravaResult.reason === "missing_write_scope") {
    return "Treino salvo. Reconecte o Strava no perfil para liberar envio automatico.";
  }

  if (stravaResult.status === "failed") {
    return "Treino salvo. Nao consegui enviar ao Strava agora; tente reconectar pelo perfil.";
  }

  return "Treino finalizado e historico salvo.";
}
