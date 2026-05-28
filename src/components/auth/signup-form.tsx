"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { Button, Field, Input } from "@/components/ui";
import { signupSchema, type SignupInput } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/browser";

export function SignupForm() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: ""
    }
  });

  async function onSubmit(values: SignupInput) {
    setLoading(true);
    setMessage(null);
    const supabase = createClient();
    const origin = typeof window !== "undefined" ? window.location.origin : process.env.NEXT_PUBLIC_SITE_URL;
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.name },
        emailRedirectTo: `${origin}/auth/callback?next=/onboarding`
      }
    });

    setLoading(false);

    if (error) {
      setMessage(
        error.message.includes("Invalid path")
          ? "O Supabase recusou o redirecionamento. Adicione a URL local em Authentication > URL Configuration."
          : error.message
      );
      return;
    }

    if (data.session) {
      router.push("/onboarding");
      router.refresh();
      return;
    }

    setMessage("Cadastro criado. Confira seu e-mail para confirmar o acesso.");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-3.5">
      <Field label="Nome" error={errors.name?.message}>
        <Input placeholder="Lucas Silva" autoComplete="name" {...register("name")} />
      </Field>
      <Field label="E-mail" error={errors.email?.message}>
        <Input placeholder="seu@email.com" autoComplete="email" {...register("email")} />
      </Field>
      <Field label="Senha" error={errors.password?.message}>
        <Input type="password" placeholder="Mínimo de 6 caracteres" autoComplete="new-password" {...register("password")} />
      </Field>
      {message ? <p className="rounded-2xl border border-[var(--border)] bg-white/5 p-3 text-sm text-[var(--muted)]">{message}</p> : null}
      <Button type="submit" className="h-12 w-full" disabled={loading}>
        {loading ? "Criando..." : "Criar conta"}
      </Button>
      <SocialAuthButtons />
      <p className="text-center text-[13px] text-[var(--muted)]">
        Já tem conta?{" "}
        <Link href="/login" className="font-black text-[var(--primary)] underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
