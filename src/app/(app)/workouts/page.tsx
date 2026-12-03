import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { WorkoutList } from "@/components/workouts/workout-list";
import { Button } from "@/components/ui";
import { getAuthenticatedUser, getWorkouts } from "@/lib/data";
import { prescriptionOwner } from "@/lib/prescriptions/service";

export default async function WorkoutsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const workouts = await getWorkouts(user.id);

  return (
    <div className="grid gap-4">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Treinos</h1>
          <p className="mt-1 text-[var(--muted)]">Monte, ajuste e execute suas rotinas.</p>
        </div>
        <Link href="/workouts/new">
          <Button className="px-4">
            <Plus size={18} />
            <span className="hidden sm:inline">Novo</span>
          </Button>
        </Link>
      </header>
      {user.id===prescriptionOwner() && <Link href="/workouts/prescriptions"><Button variant="secondary" className="w-full">Prescrições ChatGPT</Button></Link>}
      <WorkoutList workouts={workouts} />
    </div>
  );
}
