import { notFound, redirect } from "next/navigation";
import { WorkoutForm } from "@/components/workouts/workout-form";
import { getAuthenticatedUser, getExercises, getWorkoutById } from "@/lib/data";

export default async function EditWorkoutPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const [workout, exercises] = await Promise.all([getWorkoutById(user.id, id), getExercises(user.id)]);

  if (!workout) notFound();

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-4xl font-black tracking-tight">Editar treino</h1>
        <p className="mt-1 text-[var(--muted)]">Ajuste a rotina e a prescrição.</p>
      </header>
      <WorkoutForm exercises={exercises} initialData={workout} mode="edit" />
    </div>
  );
}
