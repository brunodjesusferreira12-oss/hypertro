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
    <main className="relative mx-auto flex min-h-screen w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-5">
      <div className="absolute inset-0 -z-10">
        <img src={demoImages.hero} alt="" className="h-[58%] w-full object-cover opacity-55" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-[#05090c]/72 to-[#05090c]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#05090c] via-[#05090c]/70 to-transparent" />
      </div>

      <section className="mt-10 grid gap-8">
        <Logo />
        <div>
          <h1 className="max-w-[12rem] text-5xl font-black leading-[0.98] tracking-tight">Bem-vindo de volta!</h1>
          <p className="mt-4 max-w-[15rem] text-lg leading-7 text-[var(--muted)]">Faca login para continuar sua jornada.</p>
        </div>
      </section>

      <Card className="mt-auto rounded-[30px] p-6">
        <LoginForm />
      </Card>
    </main>
  );
}
