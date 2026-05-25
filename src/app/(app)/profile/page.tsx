import { redirect } from "next/navigation";
import { ProfileClient } from "@/components/profile/profile-client";
import { ensureProfile, getAuthenticatedUser, getBodyMeasurements, getGoals, getRecentSessions, getUserSettings } from "@/lib/data";

export default async function ProfilePage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const [profile, settings, sessions, goals, measurements] = await Promise.all([
    ensureProfile(user),
    getUserSettings(user.id),
    getRecentSessions(user.id, 200),
    getGoals(user.id),
    getBodyMeasurements(user.id)
  ]);

  return (
    <ProfileClient
      profile={profile}
      email={user.email || ""}
      settings={settings}
      sessions={sessions}
      goals={goals}
      measurements={measurements}
    />
  );
}
