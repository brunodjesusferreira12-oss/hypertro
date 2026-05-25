import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { Logo } from "@/components/layout/logo";
import { Card } from "@/components/ui";
import { getAuthenticatedUser, demoImages } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getAuthenticatedUser();

  if (user) {
    redirect("/home");
  }

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="absolute inset-0 -z-10">
        <img src={demoImages.hero} alt="" className="h-[54%] w-full object-cover opacity-55" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-[#05090c]/72 to-[#05090c]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#05090c] via-[#05090c]/70 to-transparent" />
      </div>

      <section className="mt-6 grid gap-5">
        <Logo />
        <div>
          <h1 className="max-w-[11rem] text-[2.25rem] font-black leading-[0.98] tracking-tight">Bem-vindo de volta!</h1>
          <p className="mt-3 max-w-[13rem] text-sm leading-6 text-[var(--muted)]">Faca login para continuar sua jornada.</p>
        </div>
      </section>

      <Card className="mt-auto rounded-[24px] p-4">
        <LoginForm />
      </Card>
    </main>
  );
}
