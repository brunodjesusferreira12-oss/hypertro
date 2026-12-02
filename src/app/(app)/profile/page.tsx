import { redirect } from "next/navigation";
import { ProfileClient } from "@/components/profile/profile-client";
import {getOwnTrainingExportState} from "@/lib/training-export/service";
import {
  ensureProfile,
  getAuthenticatedUser,
  getBodyMeasurements,
  getConnectedAccounts,
  getGoals,
  getRecentSessions,
  getUserSettings
} from "@/lib/data";

export const maxDuration = 60;

export default async function ProfilePage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const [profile, settings, sessions, goals, measurements, connectedAccounts, trainingExport] = await Promise.all([
    ensureProfile(user),
    getUserSettings(user.id),
    getRecentSessions(user.id, 200),
    getGoals(user.id),
    getBodyMeasurements(user.id),
    getConnectedAccounts(user.id),
    getOwnTrainingExportState()
  ]);

  return (
    <ProfileClient
      profile={profile}
      email={user.email || ""}
      settings={settings}
      sessions={sessions}
      goals={goals}
      measurements={measurements}
      connectedAccounts={connectedAccounts}
      trainingExport={trainingExport}
    />
  );
}
