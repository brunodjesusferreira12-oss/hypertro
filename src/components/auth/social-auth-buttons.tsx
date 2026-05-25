"use client";

import { useState } from "react";
import { Apple } from "lucide-react";
import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/browser";

type SocialProvider = "google" | "apple";

export function SocialAuthButtons() {
  const [loadingProvider, setLoadingProvider] = useState<SocialProvider | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function signIn(provider: SocialProvider) {
    setLoadingProvider(provider);
    setMessage(null);

    const origin = typeof window !== "undefined" ? window.location.origin : process.env.NEXT_PUBLIC_SITE_URL;
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${origin}/auth/callback?next=/home`
      }
    });

    if (error) {
      setLoadingProvider(null);
      setMessage(
        error.message.includes("Unsupported provider")
          ? "Ative este provedor em Authentication > Providers no Supabase."
          : error.message
      );
    }
  }

  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
        <span className="h-px flex-1 bg-white/15" />
        ou continue com
        <span className="h-px flex-1 bg-white/15" />
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant="secondary"
          className="min-h-11 bg-white/[0.035]"
          disabled={loadingProvider !== null}
          onClick={() => signIn("google")}
        >
          <span className="grid size-6 place-items-center rounded-full bg-white text-sm font-black text-[#4285f4]">G</span>
          {loadingProvider === "google" ? "Abrindo..." : "Google"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="min-h-11 bg-white/[0.035]"
          disabled={loadingProvider !== null}
          onClick={() => signIn("apple")}
        >
          <span className="grid size-6 place-items-center rounded-full bg-white text-black">
            <Apple size={15} fill="currentColor" />
          </span>
          {loadingProvider === "apple" ? "Abrindo..." : "Apple"}
        </Button>
      </div>
      {message ? <p className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">{message}</p> : null}
    </div>
  );
}
