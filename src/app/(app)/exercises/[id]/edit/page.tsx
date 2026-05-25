import { notFound, redirect } from "next/navigation";
import { ExerciseWizard } from "@/components/exercises/exercise-wizard";
import { getAuthenticatedUser, getExerciseById } from "@/lib/data";

export default async function EditExercisePage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const exercise = await getExerciseById(user.id, id);

  if (!exercise) notFound();

  return <ExerciseWizard initialData={exercise} mode="edit" />;
}
