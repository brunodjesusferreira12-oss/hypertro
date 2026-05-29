import { redirect } from "next/navigation";
import { StatsDashboard } from "@/components/stats/stats-dashboard";
import { getAuthenticatedUser, getStatsData } from "@/lib/data";

const validTabs = new Set(["overview", "workouts", "exercises", "body"]);

export default async function StatisticsPage({
  searchParams
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const data = await getStatsData(user.id);
  const params = await searchParams;
  const tab = params?.tab && validTabs.has(params.tab) ? params.tab : "overview";

  return <StatsDashboard data={data} activeTab={tab} />;
}
