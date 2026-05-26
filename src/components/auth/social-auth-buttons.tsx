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
    <div className="grid gap-3.5">
      <div className="flex items-center gap-3 text-[0.82rem] text-white/58">
        <span className="h-px flex-1 bg-white/15" />
        ou continue com
        <span className="h-px flex-1 bg-white/15" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="secondary"
          className="min-h-[3.05rem] rounded-[1.05rem] border-white/12 bg-[#071016]/35 text-[0.98rem] font-black"
          disabled={loadingProvider !== null}
          onClick={() => signIn("google")}
        >
          <GoogleMark />
          {loadingProvider === "google" ? "Abrindo..." : "Google"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="min-h-[3.05rem] rounded-[1.05rem] border-white/12 bg-[#071016]/35 text-[0.98rem] font-black"
          disabled={loadingProvider !== null}
          onClick={() => signIn("apple")}
        >
          <span className="grid size-6 place-items-center text-white">
            <Apple size={20} fill="currentColor" />
          </span>
          {loadingProvider === "apple" ? "Abrindo..." : "Apple"}
        </Button>
      </div>
      {message ? <p className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">{message}</p> : null}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.75-.07-1.47-.19-2.16H12v4.09h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.32 2.98-7.46Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.97-.9 6.62-2.31l-3.24-2.51c-.9.6-2.04.95-3.38.95-2.6 0-4.8-1.76-5.59-4.12H3.07v2.6A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.41 14.01A6 6 0 0 1 6.1 12c0-.7.11-1.38.31-2.01v-2.6H3.07A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.61l3.34-2.6Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.87c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.96 2.88 14.69 2 12 2a10 10 0 0 0-8.93 5.39l3.34 2.6C7.2 7.63 9.4 5.87 12 5.87Z"
      />
    </svg>
  );
}
