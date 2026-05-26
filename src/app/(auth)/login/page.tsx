import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getAuthenticatedUser } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getAuthenticatedUser();

  if (user) {
    redirect("/home");
  }

  return (
    <main className="hide-scrollbar relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-x-hidden overflow-y-auto bg-[#03080b] px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-white shadow-2xl shadow-black/60">
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src="/auth-hero.png"
          alt=""
          loading="eager"
          decoding="async"
          className="absolute right-[-16%] top-[2.1rem] h-[55%] w-[86%] object-cover object-top opacity-95 saturate-[1.05]"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_15%,rgba(125,224,71,0.16),transparent_23rem)]" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-[#03080b]/38 to-[#03080b] [background-position:0_0]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#03080b_0%,rgba(3,8,11,0.92)_33%,rgba(3,8,11,0.48)_56%,rgba(3,8,11,0.04)_82%)]" />
        <div className="absolute inset-x-0 top-[48%] h-44 bg-gradient-to-b from-transparent via-[#03080b]/88 to-[#03080b]" />
      </div>

      <section className="relative z-10 mt-[clamp(2.4rem,9vh,5rem)] grid gap-[clamp(2rem,5.5vh,3.5rem)]">
        <div className="grid gap-3.5">
          <div className="relative h-12 w-20 text-[var(--primary)] drop-shadow-[0_0_18px_rgba(125,224,71,0.5)]" aria-hidden="true">
            <span className="absolute left-0 top-3.5 h-6 w-2.5 rounded-full bg-current" />
            <span className="absolute left-4 top-0 h-12 w-3.5 rounded-md bg-current" />
            <span className="absolute left-[2.35rem] top-[1.15rem] h-3 w-8 rounded-full bg-current" />
            <span className="absolute right-4 top-0 h-12 w-3.5 rounded-md bg-current" />
            <span className="absolute right-0 top-3.5 h-6 w-2.5 rounded-full bg-current" />
          </div>
          <div>
            <div className="text-[2.08rem] font-black leading-none tracking-tight">
              Hyper<span className="text-[var(--primary)]">tro</span>
            </div>
            <p className="mt-2 text-[0.92rem] font-medium leading-none text-white/70">Seu treino, sua evolução.</p>
          </div>
        </div>

        <div>
          <h1 className="max-w-[13.5rem] text-[2.55rem] font-black leading-[0.98] tracking-tight">Bem-vindo de volta!</h1>
          <p className="mt-4 max-w-[13rem] text-[1.02rem] leading-7 text-white/70">Faça login para continuar sua jornada.</p>
        </div>
      </section>

      <section className="premium-border relative z-10 mt-auto rounded-[1.7rem] border border-white/12 bg-[linear-gradient(145deg,rgba(17,27,36,0.92),rgba(5,11,15,0.94))] p-5 shadow-[0_-12px_80px_rgba(0,0,0,0.36),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-xl">
        <LoginForm />
      </section>
    </main>
  );
}
