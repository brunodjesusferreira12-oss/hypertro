import { SignupForm } from "@/components/auth/signup-form";
import { Logo } from "@/components/layout/logo";
import { Card } from "@/components/ui";

export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-8 pt-5">
      <div className="mt-12 grid gap-5">
        <Logo />
        <div>
          <h1 className="text-4xl font-black tracking-tight">Criar conta</h1>
          <p className="mt-2 text-[var(--muted)]">Comece sua evolucao com treinos e metricas reais.</p>
        </div>
      </div>
      <Card className="mt-8">
        <SignupForm />
      </Card>
    </main>
  );
}
