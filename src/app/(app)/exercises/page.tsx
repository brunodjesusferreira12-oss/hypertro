import { redirect } from "next/navigation";
import { ExerciseList } from "@/components/exercises/exercise-list";
import { getAuthenticatedUser, getExercises } from "@/lib/data";

export default async function ExercisesPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const exercises = await getExercises(user.id);

  return (
    <div className="grid gap-4">
      <header>
        <h1 className="text-3xl font-black tracking-tight">Exercícios</h1>
        <p className="mt-1 text-[var(--muted)]">Biblioteca, filtros e cadastro de movimentos.</p>
      </header>
      <ExerciseList exercises={exercises} />
    </div>
  );
}
