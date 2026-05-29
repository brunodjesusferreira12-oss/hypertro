"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useForm } from "react-hook-form";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { Button, Field, Input } from "@/components/ui";
import { loginSchema, type LoginInput } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/browser";

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      remember: true
    }
  });

  async function onSubmit(values: LoginInput) {
    setLoading(true);
    setMessage(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password
    });

    setLoading(false);

    if (error) {
      setMessage(getLoginErrorMessage(error.message));
      return;
    }

    router.push("/home");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-[1.05rem]">
      <Field label="E-mail" error={errors.email?.message}>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--primary)]" size={21} />
          <Input
            className="min-h-[3.45rem] rounded-[1.1rem] border-white/12 bg-[#071016]/55 pl-[3.25rem] text-[0.98rem] shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]"
            placeholder="seu@email.com"
            autoComplete="email"
            {...register("email")}
          />
        </div>
      </Field>

      <Field label="Senha" error={errors.password?.message}>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--primary)]" size={21} />
          <Input
            className="min-h-[3.45rem] rounded-[1.1rem] border-white/12 bg-[#071016]/55 pl-[3.25rem] pr-12 text-[0.98rem] shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]"
            type={showPassword ? "text" : "password"}
            placeholder="••••••••"
            autoComplete="current-password"
            {...register("password")}
          />
          <button
            type="button"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--primary)]"
          >
            {showPassword ? <EyeOff size={21} /> : <Eye size={21} />}
          </button>
        </div>
      </Field>

      <div className="flex items-center justify-between gap-3 py-0.5 text-[0.84rem]">
        <label className="group flex cursor-pointer items-center gap-2.5 text-white/70">
          <input type="checkbox" className="peer sr-only" {...register("remember")} />
          <span className="grid size-[1.45rem] place-items-center rounded-md border border-[var(--primary)]/55 bg-white/5 text-transparent transition peer-checked:border-[var(--primary)] peer-checked:bg-[var(--primary)] peer-checked:text-black">
            <Check size={16} strokeWidth={4} />
          </span>
          Lembrar de mim
        </label>
        <Link href="/reset-password" className="font-bold text-[var(--primary)]">
          Esqueceu sua senha?
        </Link>
      </div>

      {message ? <p className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{message}</p> : null}

      <Button type="submit" className="mt-1 min-h-[3.55rem] w-full rounded-[1.05rem] text-[1.05rem] font-black" disabled={loading}>
        {loading ? "Entrando..." : "Entrar"}
      </Button>

      <SocialAuthButtons />

      <p className="text-center text-[0.88rem] text-white/65">
        Não tem uma conta?{" "}
        <Link href="/signup" className="font-black text-[var(--primary)] underline underline-offset-2">
          Cadastre-se
        </Link>
      </p>
    </form>
  );
}

function getLoginErrorMessage(message: string) {
  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos.";
  }

  if (normalized.includes("email not confirmed")) {
    return "Confirme seu e-mail antes de entrar.";
  }

  return "Não foi possível entrar. Tente novamente.";
}
