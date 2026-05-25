import { notFound, redirect } from "next/navigation";
import { GoalForm } from "@/components/workouts/goal-form";
import { getAuthenticatedUser, getGoalById } from "@/lib/data";

export default async function EditGoalPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const goal = await getGoalById(user.id, id);

  if (!goal) notFound();

  return <GoalForm initialData={goal} mode="edit" />;
}
