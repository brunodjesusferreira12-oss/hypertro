import { notFound, redirect } from "next/navigation";
import { SessionRunner } from "@/components/workouts/session-runner";
import { getAuthenticatedUser, getWorkoutById } from "@/lib/data";

export const maxDuration = 60;

export default async function WorkoutSessionPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const workout = await getWorkoutById(user.id, id);

  if (!workout) notFound();

  return <SessionRunner workout={workout} />;
}
