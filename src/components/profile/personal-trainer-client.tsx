"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardList,
  Clock3,
  Dumbbell,
  HelpCircle,
  MessageSquare,
  MoreHorizontal,
  Plus,
  UserRound
} from "lucide-react";
import { Button, Card, Field, Input } from "@/components/ui";

const trainer = {
  name: "Lucas Almeida",
  cref: "CREF 123456-G/SP",
  specialty: "Especialista em Musculação e Hipertrofia",
  avatarUrl: "https://images.unsplash.com/photo-1594381898411-846e7d193883?auto=format&fit=crop&w=260&q=80"
};

const permissions = [
  {
    icon: Dumbbell,
    title: "Prescrever treinos",
    description: "Criar e enviar treinos personalizados"
  },
  {
    icon: ClipboardList,
    title: "Acompanhar treinos",
    description: "Ver seus treinos realizados e progresso"
  },
  {
    icon: BarChart3,
    title: "Acompanhar evolução",
    description: "Ver suas medidas, cargas e estatísticas"
  },
  {
    icon: MessageSquare,
    title: "Enviar mensagens",
    description: "Conversar e enviar orientações"
  }
];

export function PersonalTrainerClient() {
  const [showInvite, setShowInvite] = useState(false);
  const [invite, setInvite] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  function submitInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = invite.trim();

    if (!value) {
      setMessage("Informe o e-mail ou código do personal trainer.");
      return;
    }

    setMessage(`Solicitação enviada para ${value}.`);
    setShowInvite(false);
  }

  function showComingSoon(action: string) {
    setMessage(`${action} ficará disponível quando a conexão com o personal trainer estiver ativa.`);
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-3 pb-4">
      <header className="grid gap-4 pt-1">
        <Link
          href="/profile"
          aria-label="Voltar para perfil"
          className="grid size-11 place-items-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10 active:scale-95"
        >
          <ArrowLeft size={24} />
        </Link>

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[2rem] font-black leading-tight tracking-tight">Personal trainer</h1>
            <p className="mt-2 max-w-[31rem] text-sm leading-6 text-[var(--muted)]">
              Conecte-se com seu personal trainer para receber acompanhamento e treinos personalizados.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowInvite((value) => !value)}
            className="grid shrink-0 justify-items-center gap-1 text-[var(--primary)]"
          >
            <span className="grid size-14 place-items-center rounded-full border border-[rgba(125,224,71,0.2)] bg-[rgba(125,224,71,0.12)] shadow-[0_0_26px_rgba(125,224,71,0.13)]">
              <Plus size={29} />
            </span>
            <span className="text-sm font-black">Convidar</span>
          </button>
        </div>
      </header>

      {showInvite ? (
        <Card className="grid gap-3">
          <h2 className="text-lg font-black">Convidar personal trainer</h2>
          <form onSubmit={submitInvite} className="grid gap-3">
            <Field label="E-mail ou código do personal">
              <Input
                value={invite}
                onChange={(event) => setInvite(event.target.value)}
                placeholder="personal@email.com"
                autoComplete="email"
              />
            </Field>
            <Button type="submit">Enviar solicitação</Button>
          </form>
        </Card>
      ) : null}

      {message ? <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-[var(--muted)]">{message}</p> : null}

      <Card className="grid gap-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-black">Meu personal trainer</h2>
          <button
            type="button"
            aria-label="Mais opções"
            onClick={() => showComingSoon("As opções do personal trainer")}
            className="grid size-9 place-items-center rounded-full text-[var(--muted)] transition hover:bg-white/5 hover:text-white"
          >
            <MoreHorizontal size={24} />
          </button>
        </div>

        <div className="flex gap-4">
          <img
            src={trainer.avatarUrl}
            alt={trainer.name}
            loading="lazy"
            decoding="async"
            className="size-[112px] shrink-0 rounded-full object-cover ring-1 ring-white/10"
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-black leading-tight">{trainer.name}</h3>
            <p className="mt-2 flex items-center gap-2 text-sm text-[var(--muted)]">
              <span className="grid size-5 place-items-center rounded-md bg-[rgba(125,224,71,0.14)] text-[var(--primary)]">
                <UserRound size={14} />
              </span>
              {trainer.cref}
            </p>
            <p className="mt-1 text-sm leading-5 text-[var(--muted)]">{trainer.specialty}</p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => showComingSoon("A conversa")}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-white/5 px-3 text-sm font-black text-white transition hover:bg-white/10"
              >
                <MessageSquare size={19} className="text-[var(--primary)]" />
                Conversar
              </button>
              <button
                type="button"
                onClick={() => showComingSoon("A agenda")}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-white/5 px-3 text-sm font-black text-white transition hover:bg-white/10"
              >
                <CalendarDays size={19} className="text-[var(--primary)]" />
                Agendar
              </button>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-lg font-black">O que ele pode fazer</h2>
        <div className="overflow-hidden rounded-[22px] border border-[var(--border)] bg-white/[0.025]">
          {permissions.map((item) => (
            <div key={item.title} className="flex items-center gap-4 border-t border-white/10 px-4 py-4 first:border-t-0">
              <item.icon size={24} className="shrink-0 text-[var(--primary)]" />
              <div className="min-w-0 flex-1">
                <h3 className="font-black">{item.title}</h3>
                <p className="mt-1 text-sm leading-5 text-[var(--muted)]">{item.description}</p>
              </div>
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--primary)] text-black">
                <Check size={18} strokeWidth={3} />
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-black">Treinos prescritos</h2>
          <button type="button" onClick={() => showComingSoon("A lista de treinos prescritos")} className="text-sm font-black text-[var(--primary)]">
            Ver todos
          </button>
        </div>
        <button
          type="button"
          onClick={() => showComingSoon("O treino prescrito")}
          className="w-full rounded-[22px] border border-[var(--border)] bg-white/[0.035] p-4 text-left transition hover:bg-white/[0.055]"
        >
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-[rgba(125,224,71,0.15)] px-3 py-1 text-xs font-black text-[var(--primary)]">Ativo</span>
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-black">Hipertrofia Upper/Lower</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">Atualizado em 28/05/2026</p>
            </div>
            <ChevronRight className="mt-2 shrink-0 text-[var(--muted)]" />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
            <PlanMetric icon={<CalendarDays size={18} />} label="Início" value="28/05/2026" />
            <PlanMetric icon={<Clock3 size={18} />} label="Duração" value="8 semanas" />
            <PlanMetric icon={<Clock3 size={18} />} label="Frequência" value="4x por semana" />
          </div>
        </button>
      </Card>

      <Card>
        <h2 className="mb-4 text-lg font-black">Solicitações pendentes</h2>
        <button
          type="button"
          onClick={() => showComingSoon("Os detalhes da solicitação")}
          className="flex w-full items-center gap-4 rounded-[22px] border border-[var(--border)] bg-white/[0.035] p-4 text-left transition hover:bg-white/[0.055]"
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[rgba(125,224,71,0.12)] text-[var(--primary)]">
            <UserRound size={28} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="text-sm text-[var(--muted)]">Pedido enviado para</span>
            <strong className="mt-1 block text-lg leading-tight">Lucas Almeida</strong>
            <span className="mt-1 block text-sm text-[var(--muted)]">Aguardando aceite</span>
          </span>
          <span className="rounded-xl bg-orange-500/14 px-3 py-2 text-xs font-black text-orange-300">Pendente</span>
          <ChevronRight className="shrink-0 text-[var(--muted)]" />
        </button>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-black">Perguntas frequentes</h2>
          <Link href="/help" className="text-sm font-black text-[var(--primary)]">
            Ver todas
          </Link>
        </div>
        <Link
          href="/help"
          className="flex items-center gap-4 rounded-[22px] border border-[var(--border)] bg-white/[0.035] px-4 py-4 transition hover:bg-white/[0.055]"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/5 text-[var(--muted)]">
            <HelpCircle size={24} />
          </span>
          <strong className="min-w-0 flex-1 text-sm">Como funciona o acompanhamento com o personal?</strong>
          <ChevronRight className="shrink-0 text-[var(--primary)]" />
        </Link>
      </Card>
    </div>
  );
}

function PlanMetric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-2 grid size-9 place-items-center rounded-full bg-white/8 text-[var(--muted)]">{icon}</div>
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <strong className="mt-0.5 block text-xs leading-tight text-white sm:text-sm">{value}</strong>
    </div>
  );
}
