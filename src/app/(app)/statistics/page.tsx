import { redirect } from "next/navigation";
import { StatsDashboard } from "@/components/stats/stats-dashboard";
import { getAuthenticatedUser, getStatsData } from "@/lib/data";

export default async function StatisticsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const data = await getStatsData(user.id);

  return <StatsDashboard data={data} />;
}
