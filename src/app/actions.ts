"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  bodyMeasurementSchema,
  completeWorkoutSessionSchema,
  exerciseSchema,
  goalSchema,
  onboardingSchema,
  profileSchema,
  settingsSchema,
  workoutSchema,
  type BodyMeasurementInput,
  type CompleteWorkoutSessionInput,
  type ExerciseInput,
  type GoalInput,
  type OnboardingInput,
  type ProfileInput,
  type SettingsInput,
  type WorkoutInput
} from "@/lib/schemas";
import type { GoalType, PrimaryGoal } from "@/lib/types";
import { exportWorkoutSessionToStrava, type StravaExportResult } from "@/lib/strava";
import { splitTextList } from "@/lib/utils";
import { deleteOwnStravaAccount } from "@/lib/strava-account-store";
import { persistOwnWorkoutCompletion } from "@/lib/workout-completion-store";
import {isOwnImportedWorkout} from "@/lib/prescriptions/service";
import {processOwnCompletedWorkout} from "@/lib/training-export/service";

export type ActionResult = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[] | undefined>;
  completionRetry?: "same" | "edit";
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
    return { supabase, user: null, error: { ok: false, message: "Sessão expirada. Entre novamente." } satisfies ActionResult };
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
    .is("archived_at", null)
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

  return { ok: true, message: "Exercício cadastrado com sucesso." };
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

  return { ok: true, message: "Exercício atualizado." };
}

export async function deleteExerciseAction(id: string): Promise<ActionResult> {
  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const { error: deleteError } = await supabase
    .from("exercises")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("is_system", false);

  if (deleteError) {
    return { ok: false, message: deleteError.message };
  }

  revalidatePath("/exercises");
  return { ok: true, message: "Exercício arquivado; histórico preservado." };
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
    return { ok: false, message: workoutError?.message || "Não foi possível criar o treino." };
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

  try{if(await isOwnImportedWorkout(id))return {ok:false,message:"Use a edição individual da ficha ChatGPT."}}catch{return {ok:false,message:"Não foi possível verificar a origem da ficha."}}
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
        birth_date: values.birth_date || null,
        sex: values.sex || null,
        activity_level: values.activity_level || null,
        height_cm: values.height_cm,
        current_weight_kg: values.current_weight_kg,
        initial_weight_kg: values.initial_weight_kg,
        desired_weight_kg: values.desired_weight_kg,
        main_goal: values.main_goal,
        primary_goal: values.primary_goal || null,
        goal_deadline_months: values.goal_deadline_months || null
      },
      { onConflict: "user_id" }
    );

  if (updateError) return { ok: false, message: updateError.message };

  revalidatePath("/profile");
  revalidatePath("/home");
  return { ok: true, message: "Perfil atualizado." };
}

export async function completeOnboardingAction(input: OnboardingInput): Promise<ActionResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  const values = parsed.data;
  const goal = getOnboardingGoal(values.primary_goal);
  const dueDate = values.goal_deadline_months ? addMonths(new Date(), values.goal_deadline_months).toISOString().slice(0, 10) : null;
  const desiredWeightKg = getDesiredWeight(values.primary_goal, values.current_weight_kg);
  const goalStartValue =
    values.primary_goal === "muscle_gain"
      ? values.muscle_mass_kg || 0
      : values.primary_goal === "fat_loss"
        ? values.current_weight_kg
        : 0;
  const goalTargetValue =
    values.primary_goal === "muscle_gain"
      ? goalStartValue > 0
        ? goalStartValue + 5
        : 5
      : values.primary_goal === "fat_loss"
        ? desiredWeightKg
        : goal.targetValue;

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(
      {
        user_id: user.id,
        full_name: values.full_name,
        birth_date: values.birth_date,
        sex: values.sex,
        activity_level: values.activity_level,
        height_cm: values.height_cm,
        current_weight_kg: values.current_weight_kg,
        initial_weight_kg: values.current_weight_kg,
        desired_weight_kg: desiredWeightKg,
        main_goal: goal.title,
        primary_goal: values.primary_goal,
        goal_deadline_months: values.goal_deadline_months || null,
        onboarding_completed_at: new Date().toISOString()
      },
      { onConflict: "user_id" }
    );

  if (profileError) return { ok: false, message: profileError.message };

  const { error: measurementError } = await supabase.from("body_measurements").insert({
    user_id: user.id,
    measured_at: new Date().toISOString().slice(0, 10),
    weight_kg: values.current_weight_kg,
    body_fat_percent: values.body_fat_percent || null,
    muscle_mass_kg: values.muscle_mass_kg || null,
    neck_cm: values.neck_cm || null,
    chest_cm: values.chest_cm || null,
    waist_cm: values.waist_cm || null,
    hips_cm: values.hips_cm || null,
    arm_cm: values.arm_cm || null,
    thigh_cm: values.thigh_cm || null,
    calf_cm: values.calf_cm || null,
    notes: "Registro inicial do onboarding"
  });

  if (measurementError) return { ok: false, message: measurementError.message };

  await supabase.from("goals").insert({
    user_id: user.id,
    title: goal.title,
    goal_type: goal.type,
    start_value: goalStartValue,
    current_value: goalStartValue,
    target_value: goalTargetValue,
    unit: goal.unit,
    due_date: dueDate,
    status: "active"
  });

  revalidatePath("/home");
  revalidatePath("/profile");
  revalidatePath("/statistics");
  revalidatePath("/onboarding");

  return { ok: true, message: "Cadastro inicial concluído." };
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
  return { ok: true, message: "Preferências salvas." };
}

export async function disconnectConnectedAccountAction(provider: "strava"): Promise<ActionResult> {
  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return error;

  if (provider !== "strava") return { ok: false, message: "Provedor inválido." };
  const removed = await deleteOwnStravaAccount(supabase, user.id);
  if (!removed) return { ok: false, message: "Não foi possível remover a conexão." };

  revalidatePath("/profile");
  return { ok: true, message: "Conexão removida." };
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
    neck_cm: parsed.data.neck_cm || null,
    chest_cm: parsed.data.chest_cm || null,
    waist_cm: parsed.data.waist_cm || null,
    hips_cm: parsed.data.hips_cm || null,
    arm_cm: parsed.data.arm_cm || null,
    thigh_cm: parsed.data.thigh_cm || null,
    calf_cm: parsed.data.calf_cm || null,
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
  if (!parsed.success) return { ...zodFailure(parsed.error), completionRetry: "edit" };

  const { supabase, user, error } = await getSessionContext();
  if (error || !user) return { ok: false, message: "Sessão expirada. Entre novamente.", completionRetry: "same" };

  const values = parsed.data;
  const result = await persistOwnWorkoutCompletion(supabase, user.id, values);
  if (!result.ok) {
    return result.rejected
      ? { ok: false, message: "Treino rejeitado: revise a ficha e as séries antes de tentar novamente.", completionRetry: "edit" }
      : { ok: false, message: "Não foi possível confirmar o salvamento. Tente finalizar novamente sem alterar os dados.", completionRetry: "same" };
  }

  // The transaction has committed. External I/O is intentionally separate.
  // A replay must not create a second Strava activity.
  let message = "Treino já finalizado e histórico salvo.";
  if (result.created) {
    await processOwnCompletedWorkout(user.id);
    try {
      const stravaResult = await exportWorkoutSessionToStrava({
        supabase, userId: user.id, sessionId: result.sessionId,
        workoutId: values.workout_id, startedAt: values.started_at,
        durationSeconds: values.duration_seconds, sets: values.sets
      });
      message = getWorkoutCompletionMessage(stravaResult);
    } catch {
      message = "Treino salvo. Não foi possível confirmar o envio ao Strava.";
    }
  }
  revalidatePath("/home");
  revalidatePath("/statistics");
  revalidatePath("/workouts");
  revalidatePath("/profile");
  return { ok: true, message };
}

function getOnboardingGoal(primaryGoal: PrimaryGoal): { title: string; type: GoalType; unit: string; targetValue: number } {
  const goals = {
    muscle_gain: { title: "Ganho de massa muscular", type: "muscle_mass", unit: "kg", targetValue: 5 },
    fat_loss: { title: "Perda de gordura", type: "weight", unit: "kg", targetValue: 0 },
    performance: { title: "Melhora de performance", type: "frequency", unit: "treinos/semana", targetValue: 4 },
    wellness: { title: "Saúde e bem-estar", type: "time", unit: "min/semana", targetValue: 180 },
    other: { title: "Objetivo personalizado", type: "frequency", unit: "treinos/semana", targetValue: 3 }
  } satisfies Record<PrimaryGoal, { title: string; type: GoalType; unit: string; targetValue: number }>;

  return goals[primaryGoal];
}

function getDesiredWeight(primaryGoal: PrimaryGoal, currentWeightKg: number) {
  if (primaryGoal === "fat_loss") return Number((currentWeightKg * 0.93).toFixed(1));
  if (primaryGoal === "muscle_gain") return Number((currentWeightKg + 5).toFixed(1));
  return currentWeightKg;
}

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

function getWorkoutCompletionMessage(stravaResult: StravaExportResult) {
  if (stravaResult.status === "exported") {
    return "Treino finalizado, histórico salvo e enviado ao Strava.";
  }

  if (stravaResult.status === "skipped" && stravaResult.reason === "missing_write_scope") {
    return "Treino salvo. Reconecte o Strava no perfil para liberar envio automático.";
  }

  if (stravaResult.status === "failed") {
    return "Treino salvo. Não consegui enviar ao Strava agora; tente reconectar pelo perfil.";
  }

  return "Treino finalizado e histórico salvo.";
}
