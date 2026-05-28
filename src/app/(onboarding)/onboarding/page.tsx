import { redirect } from "next/navigation";
import { ThemeController } from "@/components/layout/theme-controller";
import { OnboardingClient } from "@/components/onboarding/onboarding-client";
import { ensureProfile, getAuthenticatedUser, getUserSettings, needsOnboarding } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const [profile, settings] = await Promise.all([ensureProfile(user), getUserSettings(user.id)]);

  if (!needsOnboarding(profile)) {
    redirect("/home");
  }

  return (
    <main className="hide-scrollbar mx-auto min-h-dvh w-full max-w-md overflow-x-hidden overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] text-white">
      <ThemeController theme={settings.theme} />
      <OnboardingClient profile={profile} email={user.email || ""} />
    </main>
  );
}
