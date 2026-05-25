"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useForm } from "react-hook-form";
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
      setMessage(error.message);
      return;
    }

    router.push("/home");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      <Field label="E-mail" error={errors.email?.message}>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--primary)]" size={19} />
          <Input className="pl-11" placeholder="seu@email.com" autoComplete="email" {...register("email")} />
        </div>
      </Field>

      <Field label="Senha" error={errors.password?.message}>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--primary)]" size={19} />
          <Input
            className="pl-11 pr-11"
            type={showPassword ? "text" : "password"}
            placeholder="••••••••"
            autoComplete="current-password"
            {...register("password")}
          />
          <button
            type="button"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--primary)]"
          >
            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
      </Field>

      <div className="flex items-center justify-between gap-3 text-[13px]">
        <label className="flex items-center gap-2.5 text-[var(--muted)]">
          <input
            type="checkbox"
            className="size-5 accent-[var(--primary)]"
            {...register("remember")}
          />
          Lembrar de mim
        </label>
        <Link href="/reset-password" className="font-bold text-[var(--primary)]">
          Esqueceu sua senha?
        </Link>
      </div>

      {message ? <p className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{message}</p> : null}

      <Button type="submit" className="h-12 w-full text-base" disabled={loading}>
        {loading ? "Entrando..." : "Entrar"}
      </Button>

      <div className="grid gap-3">
        <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
          <span className="h-px flex-1 bg-white/15" />
          ou continue com
          <span className="h-px flex-1 bg-white/15" />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Button type="button" variant="secondary" className="min-h-11">Google</Button>
          <Button type="button" variant="secondary" className="min-h-11">Apple</Button>
        </div>
      </div>

      <p className="text-center text-[13px] text-[var(--muted)]">
        Nao tem uma conta?{" "}
        <Link href="/signup" className="font-black text-[var(--primary)] underline">
          Cadastre-se
        </Link>
      </p>
    </form>
  );
}
