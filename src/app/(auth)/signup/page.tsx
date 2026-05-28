import { SignupForm } from "@/components/auth/signup-form";
import { Logo } from "@/components/layout/logo";
import { Card } from "@/components/ui";

export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="mt-7 grid gap-4">
        <Logo />
        <div>
          <h1 className="text-3xl font-black tracking-tight">Criar conta</h1>
          <p className="mt-1.5 text-sm leading-6 text-[var(--muted)]">Comece sua evolução com treinos e métricas reais.</p>
        </div>
      </div>
      <Card className="mt-6">
        <SignupForm />
      </Card>
    </main>
  );
}
