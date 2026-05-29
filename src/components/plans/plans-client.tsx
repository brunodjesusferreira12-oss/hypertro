"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, Lock, ShieldCheck, Star, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const freeFeatures = [
  { label: "Treinos personalizados", enabled: true },
  { label: "Biblioteca de exercícios", enabled: true },
  { label: "Histórico de treinos", enabled: true },
  { label: "Registro de cargas e repetições", enabled: true },
  { label: "Estatísticas básicas", enabled: true },
  { label: "Treinos ilimitados", enabled: false },
  { label: "Estatísticas avançadas", enabled: false },
  { label: "Integração com Strava", enabled: false },
  { label: "Registro fotográfico", enabled: false },
  { label: "E muito mais...", enabled: false }
];

const proFeatures = [
  "Tudo do plano Free",
  "Treinos ilimitados",
  "Metas ilimitadas",
  "Estatísticas avançadas",
  "Evolução de cargas por exercício",
  "Integração com Strava",
  "Registro fotográfico de evolução",
  "Backup na nuvem",
  "Relatórios e gráficos avançados",
  "E muito mais..."
];

export function PlansClient() {
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="mx-auto grid max-w-5xl gap-5 pb-4">
      <header className="flex items-start gap-3">
        <Link
          href="/profile"
          aria-label="Voltar para perfil"
          className="mt-1 grid size-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10 active:scale-95"
        >
          <ArrowLeft size={22} />
        </Link>
        <div>
          <h1 className="text-[1.85rem] font-black leading-tight tracking-tight">Planos</h1>
          <p className="mt-1 text-sm leading-6 text-[var(--muted)]">Escolha o plano ideal para seus objetivos.</p>
        </div>
      </header>

      <section className="grid gap-3">
        <p className="text-sm font-semibold text-[var(--muted)]">Seu plano atual</p>
        <div className="premium-border glass-card flex items-center gap-4 rounded-[22px] p-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[rgba(125,224,71,0.14)] text-[var(--primary)] shadow-[0_0_24px_rgba(125,224,71,0.12)]">
            <UserRound size={28} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-black">Hypertro Free</h2>
            <p className="mt-0.5 text-sm text-[var(--muted)]">Plano gratuito</p>
          </div>
          <span className="rounded-full bg-white/8 px-4 py-2 text-sm font-black text-[var(--primary)]">Ativo</span>
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="text-base font-black">Compare os planos</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <PlanCard
            title="Hypertro Free"
            subtitle="Plano gratuito"
            icon={<UserRound size={27} />}
            muted
            footer={
              <button
                type="button"
                disabled
                className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm font-black text-[var(--muted)] opacity-80"
              >
                Plano atual
              </button>
            }
          >
            <FeatureList>
              {freeFeatures.map((feature) => (
                <li key={feature.label} className={cn("flex items-center gap-3", feature.enabled ? "text-white" : "text-[var(--muted-strong)]")}>
                  {feature.enabled ? <Check size={18} className="text-[var(--primary)]" /> : <Lock size={16} className="text-[var(--muted-strong)]" />}
                  <span>{feature.label}</span>
                </li>
              ))}
            </FeatureList>
          </PlanCard>

          <PlanCard
            title="Hypertro Pro"
            subtitle="Desbloqueie todo o seu potencial"
            icon={<Star size={29} />}
            pro
            badge="Mais popular"
            footer={
              <div className="mt-5 grid gap-3 sm:grid-cols-[0.85fr_1fr] sm:items-center">
                <div>
                  <span className="text-[1.75rem] font-black leading-none text-[var(--primary)]">R$ 14,90</span>
                  <span className="ml-1 text-sm font-semibold text-[var(--muted)]">/mês</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMessage("Checkout em breve. O layout já está preparado para a assinatura Pro.")}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-black text-black shadow-[0_0_32px_rgba(125,224,71,0.22)] transition hover:bg-[var(--primary-strong)] active:scale-[0.99]"
                >
                  Assinar agora <ChevronRight size={19} />
                </button>
              </div>
            }
          >
            <FeatureList>
              {proFeatures.map((feature) => (
                <li key={feature} className="flex items-center gap-3 text-white">
                  <Check size={18} className="text-[var(--primary)]" />
                  <span>{feature}</span>
                </li>
              ))}
            </FeatureList>
          </PlanCard>
        </div>
      </section>

      <footer className="grid justify-items-center gap-4 text-center">
        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-[var(--muted)]">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck size={19} className="text-[var(--primary)]" />
            Pagamento seguro.
          </span>
          <span>Cancele quando quiser.</span>
        </p>
        {message ? (
          <p className="w-full max-w-lg rounded-2xl border border-[rgba(125,224,71,0.28)] bg-[rgba(125,224,71,0.1)] px-4 py-3 text-sm font-semibold text-[var(--primary)]">
            {message}
          </p>
        ) : null}
        <button type="button" className="text-sm font-black text-[var(--primary)]" onClick={() => setMessage("Restauração de compras será habilitada junto com o checkout.")}>
          Restaurar compras
        </button>
      </footer>
    </div>
  );
}

function PlanCard({
  title,
  subtitle,
  icon,
  badge,
  pro,
  muted,
  children,
  footer
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  badge?: string;
  pro?: boolean;
  muted?: boolean;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-[24px] border bg-[linear-gradient(145deg,rgba(19,30,39,0.92),rgba(7,13,18,0.96))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
        pro ? "border-[rgba(125,224,71,0.72)] shadow-[0_0_42px_rgba(125,224,71,0.13)]" : "border-white/12",
        muted && "opacity-95"
      )}
    >
      {pro ? <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_0%,rgba(125,224,71,0.13),transparent_16rem)]" /> : null}
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-4">
            <span
              className={cn(
                "grid size-14 shrink-0 place-items-center rounded-full",
                pro ? "bg-[var(--primary)] text-black shadow-[0_0_26px_rgba(125,224,71,0.22)]" : "bg-white/7 text-[var(--muted)]"
              )}
            >
              {icon}
            </span>
            <div>
              <h3 className="text-lg font-black">{title}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>
            </div>
          </div>
          {badge ? (
            <span className="rounded-xl bg-[rgba(125,224,71,0.18)] px-3 py-1 text-xs font-black text-[var(--primary)]">
              {badge}
            </span>
          ) : null}
        </div>
        <div className="my-5 h-px bg-white/10" />
        {children}
        {footer}
      </div>
    </article>
  );
}

function FeatureList({ children }: { children: React.ReactNode }) {
  return <ul className="grid gap-3 text-sm leading-5">{children}</ul>;
}
