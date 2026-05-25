import { redirect } from "next/navigation";
import { MobileShell } from "@/components/layout/mobile-shell";
import { ThemeController } from "@/components/layout/theme-controller";
import { getAuthenticatedUser, getUserSettings } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const settings = await getUserSettings(user.id);

  return (
    <MobileShell>
      <ThemeController theme={settings.theme} />
      {children}
    </MobileShell>
  );
}
