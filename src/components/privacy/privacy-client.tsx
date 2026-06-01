"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, BarChart3, ChevronRight, CloudDownload, KeyRound, Lock, ShieldCheck, Trash2, Trophy, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const visibilitySettings = [
  {
    key: "publicProfile",
    title: "Perfil público",
    description: "Permitir que outras pessoas vejam seu perfil.",
    icon: UserRound
  },
  {
    key: "showStats",
    title: "Exibir estatísticas",
    description: "Permitir que outros vejam suas estatísticas.",
    icon: BarChart3
  },
  {
    key: "showAchievements",
    title: "Exibir conquistas e metas",
    description: "Permitir que outros vejam suas conquistas.",
    icon: Trophy
  }
] as const;

const dataActions = [
  {
    title: "Dados e permissões",
    description: "Gerencie quais dados o app pode acessar.",
    icon: Lock,
    message: "Em breve você poderá revisar permissões detalhadas aqui."
  },
  {
    title: "Exportar meus dados",
    description: "Baixe uma cópia dos seus dados.",
    icon: CloudDownload,
    message: "A exportação será preparada em breve. Seus dados continuam seguros no Hypertro."
  },
  {
    title: "Excluir minha conta",
    description: "Remova sua conta e todos os seus dados.",
    icon: Trash2,
    danger: true,
    message: "A exclusão definitiva será habilitada com uma etapa extra de confirmação."
  }
];

const securityActions = [
  {
    title: "Sessões ativas",
    description: "Veja os dispositivos onde sua conta está conectada.",
    icon: ShieldCheck,
    rightLabel: "2",
    message: "Gerenciamento de sessões será habilitado em breve."
  },
  {
    title: "Alterar senha",
    description: "Atualize sua senha de acesso.",
    icon: KeyRound,
    href: "/reset-password"
  }
];

export function PrivacyClient() {
  const [settings, setSettings] = useState({
    publicProfile: true,
    showStats: true,
    showAchievements: false
  });
  const [message, setMessage] = useState<string | null>(null);

  function toggleSetting(key: keyof typeof settings) {
    setSettings((current) => ({ ...current, [key]: !current[key] }));
    setMessage("Preferência atualizada nesta sessão.");
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-6 pb-4">
      <header className="flex items-start gap-3 pt-1">
        <Link
          href="/home"
          aria-label="Voltar"
          className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10 active:scale-95"
        >
          <ArrowLeft size={22} />
        </Link>
        <div>
          <h1 className="text-[2rem] font-black leading-tight tracking-tight">Privacidade</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Gerencie suas informações e preferências de privacidade.</p>
        </div>
      </header>

      <PrivacySection title="Visibilidade do perfil">
        {visibilitySettings.map((item) => {
          const Icon = item.icon;
          const checked = settings[item.key];
          return (
            <Row key={item.key} icon={<Icon size={25} />} title={item.title} description={item.description}>
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => toggleSetting(item.key)}
                className={cn(
                  "relative h-8 w-14 rounded-full border transition active:scale-95",
                  checked
                    ? "border-[rgba(125,224,71,0.5)] bg-[var(--primary)] shadow-[0_0_20px_rgba(125,224,71,0.22)]"
                    : "border-white/12 bg-[var(--muted-strong)]/55"
                )}
              >
                <span
                  className={cn(
                    "absolute top-1 size-6 rounded-full bg-white shadow-lg transition",
                    checked ? "left-7" : "left-1"
                  )}
                />
              </button>
            </Row>
          );
        })}
      </PrivacySection>

      <PrivacySection title="Compartilhamento de dados">
        {dataActions.map((item) => (
          <ActionRow key={item.title} {...item} onAction={() => setMessage(item.message)} />
        ))}
      </PrivacySection>

      <PrivacySection title="Segurança da conta">
        {securityActions.map((item) => (
          <ActionRow key={item.title} {...item} onAction={() => item.message && setMessage(item.message)} />
        ))}
      </PrivacySection>

      {message ? (
        <div className="rounded-[18px] border border-[rgba(125,224,71,0.28)] bg-[rgba(125,224,71,0.1)] px-4 py-3 text-sm font-semibold leading-6 text-[var(--primary)]">
          {message}
        </div>
      ) : null}

      <footer className="relative overflow-hidden rounded-[22px] border border-[var(--border)] bg-white/[0.035] p-4">
        <div className="flex items-center gap-4 pr-16">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[rgba(125,224,71,0.12)] text-[var(--primary)]">
            <ShieldCheck size={27} />
          </span>
          <div>
            <h2 className="text-base font-black">Levamos sua privacidade a sério.</h2>
            <p className="mt-1 text-sm leading-5 text-[var(--muted)]">Seus dados estão protegidos e nunca serão compartilhados sem seu consentimento.</p>
          </div>
        </div>
        <Lock className="absolute -bottom-2 right-6 text-white/12" size={72} />
      </footer>
    </div>
  );
}

function PrivacySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-lg font-black">{title}</h2>
      <div className="grid overflow-hidden rounded-[22px] border border-[var(--border)] bg-white/[0.035]">{children}</div>
    </section>
  );
}

function Row({
  icon,
  title,
  description,
  children,
  danger
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <div className="flex items-center gap-4 border-b border-white/8 px-4 py-4 last:border-b-0">
      <span
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-full bg-[rgba(125,224,71,0.12)] text-[var(--primary)]",
          danger && "bg-red-500/10 text-red-400"
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-black leading-tight">{title}</h3>
        <p className="mt-1 text-sm leading-5 text-[var(--muted)]">{description}</p>
      </div>
      {children}
    </div>
  );
}

function ActionRow({
  title,
  description,
  icon: Icon,
  rightLabel,
  danger,
  href,
  onAction
}: {
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number }>;
  rightLabel?: string;
  danger?: boolean;
  href?: string;
  onAction: () => void;
}) {
  const content = (
    <Row
      icon={<Icon size={25} />}
      title={title}
      description={description}
      danger={danger}
    >
      <span className={cn("mr-1 text-base font-black text-[var(--primary)]", danger && "text-red-400")}>{rightLabel}</span>
      <ChevronRight size={23} className="shrink-0 text-white" />
    </Row>
  );

  if (href) {
    return (
      <Link href={href} className="block transition hover:bg-white/[0.035] active:scale-[0.995]">
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onAction} className="block w-full text-left transition hover:bg-white/[0.035] active:scale-[0.995]">
      {content}
    </button>
  );
}
