"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Field, Input } from "@/components/ui";
import { createClient } from "@/lib/supabase/browser";

export function ResetPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);
    const supabase = createClient();
    const origin = typeof window !== "undefined" ? window.location.origin : process.env.NEXT_PUBLIC_SITE_URL;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/profile`
    });
    setLoading(false);
    setMessage(error ? error.message : "Enviamos as instrucoes para o seu e-mail.");
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3.5">
      <Field label="E-mail">
        <Input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="seu@email.com" type="email" required />
      </Field>
      {message ? <p className="rounded-2xl border border-[var(--border)] bg-white/5 p-3 text-sm text-[var(--muted)]">{message}</p> : null}
      <Button type="submit" className="h-12 w-full" disabled={loading}>
        {loading ? "Enviando..." : "Recuperar senha"}
      </Button>
      <Link href="/login" className="text-center text-[13px] font-bold text-[var(--primary)]">
        Voltar para login
      </Link>
    </form>
  );
}
