import { redirect } from "next/navigation";
import { MobileShell } from "@/components/layout/mobile-shell";
import { getAuthenticatedUser } from "@/lib/data";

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

  return (
    <MobileShell>
      {children}
    </MobileShell>
  );
}
