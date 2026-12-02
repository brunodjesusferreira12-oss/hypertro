export type ExerciseType = "strength" | "cardio" | "functional";
export type ExerciseLevel = "beginner" | "intermediate" | "advanced";
export type GoalType = "weight" | "frequency" | "load" | "time" | "muscle_mass";
export type GoalStatus = "active" | "completed" | "paused" | "cancelled";
export type Sex = "male" | "female" | "other";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "athlete";
export type PrimaryGoal = "muscle_gain" | "fat_loss" | "performance" | "wellness" | "other";

export type Profile = {
  id: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  initial_weight_kg: number | null;
  desired_weight_kg: number | null;
  main_goal: string | null;
  birth_date?: string | null;
  sex?: Sex | null;
  activity_level?: ActivityLevel | null;
  primary_goal?: PrimaryGoal | null;
  goal_deadline_months?: number | null;
  onboarding_completed_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type Exercise = {
  id: string;
  user_id: string | null;
  is_system: boolean;
  name: string;
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string | null;
  exercise_type: ExerciseType;
  level: ExerciseLevel | null;
  mechanics: string | null;
  description: string | null;
  image_url: string | null;
  video_url: string | null;
  tips: string[];
  default_sets: number;
  default_reps_min: number | null;
  default_reps_max: number | null;
  default_weight_kg: number | null;
  default_rest_seconds: number;
  created_at: string;
  updated_at: string;
};

export type WorkoutExercise = {
  id: string;
  user_id: string;
  workout_id: string;
  exercise_id: string;
  position: number;
  sets: number;
  target_reps_min: number | null;
  target_reps_max: number | null;
  target_weight_kg: number | null;
  rest_seconds: number;
  notes: string | null;
  exercises?: Exercise | null;
};

export type Workout = {
  id: string;
  user_id: string;
  name: string;
  objective: string | null;
  muscle_groups: string[];
  estimated_duration_minutes: number | null;
  days_of_week: number[];
  notes: string | null;
  created_at: string;
  updated_at: string;
  workout_exercises?: WorkoutExercise[];
};

export type WorkoutSession = {
  id: string;
  user_id: string;
  workout_id: string | null;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  status: "in_progress" | "completed" | "cancelled";
  notes: string | null;
  strava_activity_id?: string | null;
  strava_exported_at?: string | null;
  strava_export_error?: string | null;
  created_at: string;
  updated_at: string;
};

export type WorkoutSessionSet = {
  id: string;
  user_id: string;
  session_id: string;
  workout_exercise_id: string | null;
  exercise_id: string;
  set_number: number;
  set_type: string;
  weight_kg: number | null;
  reps: number | null;
  rest_seconds: number | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type BodyMeasurement = {
  id: string;
  user_id: string;
  measured_at: string;
  weight_kg: number | null;
  body_fat_percent: number | null;
  muscle_mass_kg: number | null;
  neck_cm?: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  calf_cm?: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type Goal = {
  id: string;
  user_id: string;
  title: string;
  goal_type: GoalType;
  target_value: number;
  current_value: number;
  start_value: number;
  unit: string;
  due_date: string | null;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
};

export type UserSettings = {
  id: string;
  user_id: string;
  weight_unit: "kg" | "lb";
  length_unit: "cm" | "in";
  theme: "dark" | "light" | "system";
  reminders_enabled: boolean;
  notifications_enabled: boolean;
  week_starts_on: number;
  created_at: string;
  updated_at: string;
};

export type ConnectedAccount = {
  id: string;
  user_id: string;
  provider: "strava";
  provider_user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  scopes: string[];
  access_token: string | null;
  refresh_token: string | null;
  token_type: string | null;
  expires_at: string | null;
  provider_data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

// Safe projection for Server Component -> Client Component.
export type ConnectedAccountSummary = Pick<ConnectedAccount, "provider" | "display_name" | "avatar_url" | "scopes">;
