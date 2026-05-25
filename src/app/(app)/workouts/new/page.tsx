import { redirect } from "next/navigation";
import { WorkoutForm } from "@/components/workouts/workout-form";
import { getAuthenticatedUser, getExercises } from "@/lib/data";

export default async function NewWorkoutPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const exercises = await getExercises(user.id);

  return (
    <div className="grid gap-4">
      <header>
        <h1 className="text-3xl font-black tracking-tight">Novo treino</h1>
        <p className="mt-1 text-[var(--muted)]">Defina exercícios, dias e prescrição base.</p>
      </header>
      <WorkoutForm exercises={exercises} />
    </div>
  );
}
