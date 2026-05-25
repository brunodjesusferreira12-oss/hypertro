import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .refine((value) => !value || z.string().url().safeParse(value).success, "Informe uma URL valida");

export const loginSchema = z.object({
  email: z.string().email("Informe um e-mail valido"),
  password: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres"),
  remember: z.boolean().optional()
});

export const signupSchema = z.object({
  name: z.string().min(2, "Informe seu nome"),
  email: z.string().email("Informe um e-mail valido"),
  password: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres")
});

export const exerciseSchema = z.object({
  name: z.string().min(2, "Informe o nome do exercicio"),
  primary_muscle: z.string().min(2, "Selecione o grupo muscular"),
  secondary_muscles: z.string().optional(),
  equipment: z.string().min(2, "Informe o equipamento"),
  exercise_type: z.enum(["strength", "cardio", "functional"]),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  mechanics: z.string().min(2, "Informe a mecanica"),
  description: z.string().max(200, "Use no maximo 200 caracteres").optional(),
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
  exercise_ids: z.array(z.string().uuid()).min(1, "Escolha ao menos um exercicio"),
  sets: z.coerce.number().min(1).max(12),
  target_reps_min: z.coerce.number().min(1).max(100),
  target_reps_max: z.coerce.number().min(1).max(100),
  rest_seconds: z.coerce.number().min(10).max(600),
  notes: z.string().optional()
});

export const goalSchema = z.object({
  title: z.string().min(2, "Informe o titulo da meta"),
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
  height_cm: z.coerce.number().min(80).max(250),
  current_weight_kg: z.coerce.number().min(20).max(400),
  initial_weight_kg: z.coerce.number().min(20).max(400),
  desired_weight_kg: z.coerce.number().min(20).max(400),
  main_goal: z.string().min(2, "Informe sua meta principal")
});

export const bodyMeasurementSchema = z.object({
  measured_at: z.string().min(1),
  weight_kg: z.coerce.number().min(20).max(400),
  body_fat_percent: z.coerce.number().min(0).max(80).optional(),
  muscle_mass_kg: z.coerce.number().min(0).max(200).optional(),
  chest_cm: z.coerce.number().min(0).max(250).optional(),
  waist_cm: z.coerce.number().min(0).max(250).optional(),
  hips_cm: z.coerce.number().min(0).max(250).optional(),
  arm_cm: z.coerce.number().min(0).max(100).optional(),
  thigh_cm: z.coerce.number().min(0).max(140).optional(),
  notes: z.string().optional()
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
  workout_exercise_id: z.string().uuid().nullable(),
  exercise_id: z.string().uuid(),
  set_number: z.number().int().min(1),
  set_type: z.string().default("normal"),
  weight_kg: z.number().min(0).nullable(),
  reps: z.number().min(0).nullable(),
  rest_seconds: z.number().min(0).nullable()
});

export const completeWorkoutSessionSchema = z.object({
  workout_id: z.string().uuid(),
  started_at: z.string(),
  ended_at: z.string(),
  duration_seconds: z.number().int().min(0),
  sets: z.array(completedSetSchema).min(1)
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ExerciseInput = z.infer<typeof exerciseSchema>;
export type WorkoutInput = z.infer<typeof workoutSchema>;
export type GoalInput = z.infer<typeof goalSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type BodyMeasurementInput = z.infer<typeof bodyMeasurementSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type CompleteWorkoutSessionInput = z.infer<typeof completeWorkoutSessionSchema>;

export type WorkoutFormValues = z.input<typeof workoutSchema>;
export type GoalFormValues = z.input<typeof goalSchema>;
export type ProfileFormValues = z.input<typeof profileSchema>;
export type BodyMeasurementFormValues = z.input<typeof bodyMeasurementSchema>;
export type SettingsFormValues = z.input<typeof settingsSchema>;
