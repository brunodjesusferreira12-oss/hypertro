import type { Exercise, Goal, Profile, Workout } from "@/lib/types";

const now = new Date().toISOString();

export const demoImages = {
  hero: "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=900&q=85",
  chest: "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=900&q=85",
  back: "https://images.unsplash.com/photo-1534367610401-9f5ed68180aa?auto=format&fit=crop&w=600&q=80",
  legs: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=600&q=80",
  shoulders: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=600&q=80",
  avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=260&q=80"
};

export function demoProfile(userId: string, email?: string | null): Profile {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    user_id: userId,
    full_name: "Lucas Silva",
    avatar_url: demoImages.avatar,
    height_cm: 178,
    current_weight_kg: 78.3,
    initial_weight_kg: 82.5,
    desired_weight_kg: 75,
    main_goal: "Ganhar massa muscular",
    created_at: now,
    updated_at: now
  };
}

export const demoExercises: Exercise[] = [
  {
    id: "10000000-0000-0000-0000-000000000001",
    user_id: "demo",
    is_system: true,
    name: "Supino reto com barra",
    primary_muscle: "Peito",
    secondary_muscles: ["Tríceps", "Ombros"],
    equipment: "Barra",
    exercise_type: "strength",
    level: "intermediate",
    mechanics: "Composto",
    description: "Exercício base para força e hipertrofia de peito.",
    image_url: demoImages.chest,
    video_url: null,
    tips: ["Mantenha as escápulas encaixadas", "Desça a barra com controle", "Empurre o chão com os pés"],
    default_sets: 4,
    default_reps_min: 8,
    default_reps_max: 10,
    default_weight_kg: 70,
    default_rest_seconds: 90,
    created_at: now,
    updated_at: now
  },
  {
    id: "10000000-0000-0000-0000-000000000002",
    user_id: "demo",
    is_system: true,
    name: "Puxada alta",
    primary_muscle: "Costas",
    secondary_muscles: ["Bíceps"],
    equipment: "Máquina",
    exercise_type: "strength",
    level: "beginner",
    mechanics: "Composto",
    description: "Puxada vertical para dorsais.",
    image_url: demoImages.back,
    video_url: null,
    tips: ["Puxe os cotovelos para baixo", "Evite balancar o tronco"],
    default_sets: 4,
    default_reps_min: 8,
    default_reps_max: 12,
    default_weight_kg: 45,
    default_rest_seconds: 90,
    created_at: now,
    updated_at: now
  }
];

export const demoWorkout: Workout = {
  id: "20000000-0000-0000-0000-000000000001",
  user_id: "demo",
  name: "Peito e Tríceps",
  objective: "Push Day",
  muscle_groups: ["Peito", "Tríceps"],
  estimated_duration_minutes: 50,
  days_of_week: [1, 4],
  notes: "Foco em progressao de carga",
  created_at: now,
  updated_at: now,
  workout_exercises: [
    {
      id: "30000000-0000-0000-0000-000000000001",
      user_id: "demo",
      workout_id: "20000000-0000-0000-0000-000000000001",
      exercise_id: demoExercises[0].id,
      position: 1,
      sets: 4,
      target_reps_min: 8,
      target_reps_max: 10,
      target_weight_kg: 70,
      rest_seconds: 90,
      notes: null,
      exercises: demoExercises[0]
    }
  ]
};

export const demoGoals: Goal[] = [
  {
    id: "40000000-0000-0000-0000-000000000001",
    user_id: "demo",
    title: "Ganhar massa muscular",
    goal_type: "muscle_mass",
    target_value: 10,
    current_value: 7.5,
    start_value: 0,
    unit: "kg",
    due_date: null,
    status: "active",
    created_at: now,
    updated_at: now
  }
];
