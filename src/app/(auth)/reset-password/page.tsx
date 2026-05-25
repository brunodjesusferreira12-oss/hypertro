import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Logo } from "@/components/layout/logo";
import { Card } from "@/components/ui";

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="mt-7 grid gap-4">
        <Logo />
        <div>
          <h1 className="text-3xl font-black tracking-tight">Recuperar senha</h1>
          <p className="mt-1.5 text-sm leading-6 text-[var(--muted)]">Informe seu e-mail para receber o link de redefinicao.</p>
        </div>
      </div>
      <Card className="mt-6">
        <ResetPasswordForm />
      </Card>
    </main>
  );
}
