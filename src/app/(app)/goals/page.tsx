import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { GoalList } from "@/components/workouts/goal-list";
import { Button } from "@/components/ui";
import { getAuthenticatedUser, getGoals } from "@/lib/data";

export default async function GoalsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const goals = await getGoals(user.id);

  return (
    <div className="grid gap-4">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Metas</h1>
          <p className="mt-1 text-[var(--muted)]">Objetivos e progresso em tempo real.</p>
        </div>
        <Link href="/goals/new">
          <Button className="px-4">
            <Plus size={18} />
          </Button>
        </Link>
      </header>
      <GoalList goals={goals} />
    </div>
  );
}
