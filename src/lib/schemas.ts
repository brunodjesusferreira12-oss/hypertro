import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .refine((value) => !value || z.string().url().safeParse(value).success, "Informe uma URL válida");

const optionalMetric = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (value === "" || value === null ? undefined : value), schema.optional());

export const loginSchema = z.object({
  email: z.string().email("Informe um e-mail válido"),
  password: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres"),
  remember: z.boolean().optional()
});

export const signupSchema = z.object({
  name: z.string().min(2, "Informe seu nome"),
  email: z.string().email("Informe um e-mail válido"),
  password: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres")
});

export const exerciseSchema = z.object({
  name: z.string().min(2, "Informe o nome do exercício"),
  primary_muscle: z.string().min(2, "Selecione o grupo muscular"),
  secondary_muscles: z.string().optional(),
  equipment: z.string().min(2, "Informe o equipamento"),
  exercise_type: z.enum(["strength", "cardio", "functional"]),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  mechanics: z.string().min(2, "Informe a mecânica"),
  description: z.string().max(200, "Use no máximo 200 caracteres").optional(),
  image_url: optionalUrl,
  video_url: optionalUrl,
  tips: z.string().optional()
});

export const workoutSchema = z.object({
  name: z.string().min(2, "Informe o nome do treino"),
  objective: z.string().optional(),
  muscle_groups: z.string().min(2, "Informe os grupos musculares"),
  estimated_duration_minutes: z.coerce.number().min(10).max(300),
  days_of_week: z.array(z.coerce.number().min(0).max(6)).min(1, "Escolha ao menos um dia"),
  exercise_ids: z.array(z.string().uuid()).min(1, "Escolha ao menos um exercício"),
  sets: z.coerce.number().min(1).max(12),
  target_reps_min: z.coerce.number().min(1).max(100),
  target_reps_max: z.coerce.number().min(1).max(100),
  rest_seconds: z.coerce.number().min(10).max(600),
  notes: z.string().optional()
});

export const goalSchema = z.object({
  title: z.string().min(2, "Informe o título da meta"),
  goal_type: z.enum(["weight", "frequency", "load", "time", "muscle_mass"]),
  target_value: z.coerce.number().min(0),
  current_value: z.coerce.number().min(0),
  start_value: z.coerce.number().min(0),
  unit: z.string().min(1),
  due_date: z.string().optional(),
  status: z.enum(["active", "completed", "paused", "cancelled"]).default("active")
});

export const profileSchema = z.object({
  full_name: z.string().min(2, "Informe seu nome"),
  avatar_url: optionalUrl,
  birth_date: z.string().optional(),
  sex: z.enum(["male", "female", "other"]).optional(),
  activity_level: z.enum(["sedentary", "light", "moderate", "active", "athlete"]).optional(),
  height_cm: z.coerce.number().min(80).max(250),
  current_weight_kg: z.coerce.number().min(20).max(400),
  initial_weight_kg: z.coerce.number().min(20).max(400),
  desired_weight_kg: z.coerce.number().min(20).max(400),
  main_goal: z.string().min(2, "Informe sua meta principal"),
  primary_goal: z.enum(["muscle_gain", "fat_loss", "performance", "wellness", "other"]).optional(),
  goal_deadline_months: optionalMetric(z.coerce.number().min(1).max(60))
});

export const bodyMeasurementSchema = z.object({
  measured_at: z.string().min(1),
  weight_kg: z.coerce.number().min(20).max(400),
  body_fat_percent: optionalMetric(z.coerce.number().min(0).max(80)),
  muscle_mass_kg: optionalMetric(z.coerce.number().min(0).max(200)),
  neck_cm: optionalMetric(z.coerce.number().min(0).max(100)),
  chest_cm: optionalMetric(z.coerce.number().min(0).max(250)),
  waist_cm: optionalMetric(z.coerce.number().min(0).max(250)),
  hips_cm: optionalMetric(z.coerce.number().min(0).max(250)),
  arm_cm: optionalMetric(z.coerce.number().min(0).max(100)),
  thigh_cm: optionalMetric(z.coerce.number().min(0).max(140)),
  calf_cm: optionalMetric(z.coerce.number().min(0).max(100)),
  notes: z.string().optional()
});

export const onboardingSchema = z.object({
  full_name: z.string().min(2, "Informe seu nome completo"),
  birth_date: z.string().min(1, "Informe sua data de nascimento"),
  sex: z.enum(["male", "female", "other"]),
  activity_level: z.enum(["sedentary", "light", "moderate", "active", "athlete"]),
  height_cm: z.coerce.number().min(80).max(250),
  current_weight_kg: z.coerce.number().min(20).max(400),
  neck_cm: optionalMetric(z.coerce.number().min(0).max(100)),
  chest_cm: optionalMetric(z.coerce.number().min(0).max(250)),
  waist_cm: optionalMetric(z.coerce.number().min(0).max(250)),
  hips_cm: optionalMetric(z.coerce.number().min(0).max(250)),
  arm_cm: optionalMetric(z.coerce.number().min(0).max(100)),
  thigh_cm: optionalMetric(z.coerce.number().min(0).max(140)),
  calf_cm: optionalMetric(z.coerce.number().min(0).max(100)),
  body_fat_percent: optionalMetric(z.coerce.number().min(0).max(80)),
  muscle_mass_kg: optionalMetric(z.coerce.number().min(0).max(200)),
  primary_goal: z.enum(["muscle_gain", "fat_loss", "performance", "wellness", "other"]),
  goal_deadline_months: optionalMetric(z.coerce.number().min(1).max(60))
});

export const settingsSchema = z.object({
  weight_unit: z.enum(["kg", "lb"]),
  length_unit: z.enum(["cm", "in"]),
  theme: z.enum(["dark", "light", "system"]),
  reminders_enabled: z.boolean(),
  notifications_enabled: z.boolean(),
  week_starts_on: z.coerce.number().min(0).max(6)
});

export const completedSetSchema = z.object({
  workout_exercise_id: z.string().uuid(),
  exercise_id: z.string().uuid(),
  set_number: z.number().int().min(1).max(2147483647),
  set_type: z.string().trim().min(1).max(100).default("normal"),
  weight_kg: z.number().min(0).max(99999.99).nullable(),
  reps: z.number().int().min(0).max(2147483647).nullable(),
  rest_seconds: z.number().int().min(0).max(2147483647).nullable()
});

export const completeWorkoutSessionSchema = z.object({
  request_id: z.string().uuid(),
  workout_id: z.string().uuid(),
  started_at: z.string().datetime({ offset: true }),
  ended_at: z.string().datetime({ offset: true }),
  duration_seconds: z.number().int().min(0).max(2147483647),
  sets: z.array(completedSetSchema).min(1).max(512)
}).refine((value) => {
  const seconds = (Date.parse(value.ended_at) - Date.parse(value.started_at)) / 1000;
  return Number.isFinite(seconds) && seconds >= 0 && Math.floor(seconds) === value.duration_seconds;
}, { message: "Horários ou duração inconsistentes.", path: ["ended_at"] });

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ExerciseInput = z.infer<typeof exerciseSchema>;
export type WorkoutInput = z.infer<typeof workoutSchema>;
export type GoalInput = z.infer<typeof goalSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type BodyMeasurementInput = z.infer<typeof bodyMeasurementSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type CompleteWorkoutSessionInput = z.infer<typeof completeWorkoutSessionSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export type WorkoutFormValues = z.input<typeof workoutSchema>;
export type GoalFormValues = z.input<typeof goalSchema>;
export type ProfileFormValues = z.input<typeof profileSchema>;
export type BodyMeasurementFormValues = z.input<typeof bodyMeasurementSchema>;
export type SettingsFormValues = z.input<typeof settingsSchema>;
export type OnboardingFormValues = z.input<typeof onboardingSchema>;
