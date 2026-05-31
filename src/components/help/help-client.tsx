"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  ChevronRight,
  CircleHelp,
  Dumbbell,
  FileText,
  Headphones,
  Info,
  Lightbulb,
  Lock,
  MessageSquare,
  PhoneCall,
  PlayCircle,
  Search,
  ShieldCheck,
  Star
} from "lucide-react";
import { cn, normalizeText } from "@/lib/utils";

const faqs = [
  {
    icon: Dumbbell,
    question: "Como criar e editar um treino?",
    answer:
      "Acesse Treinos, toque em Novo treino ou escolha um treino existente. Você pode definir dias da semana, exercícios, séries, repetições, descanso e reorganizar sua rotina quando quiser."
  },
  {
    icon: BarChart3,
    question: "Como funciona a evolução corporal?",
    answer:
      "A evolução usa seus registros de peso, altura, medidas corporais e treinos concluídos. Quanto mais você atualizar as medidas no perfil, mais consistente fica o acompanhamento."
  },
  {
    icon: Lock,
    question: "Como funciona a integração com o Strava?",
    answer:
      "Conecte sua conta na área de Perfil. Depois da autorização, os treinos finalizados no Hypertro podem ser enviados ao Strava quando a permissão de escrita estiver ativa."
  },
  {
    icon: Star,
    question: "Quais são os recursos do plano Pro?",
    answer:
      "O plano Pro desbloqueia treinos ilimitados, estatísticas avançadas, integração com Strava, evolução por exercício, registro fotográfico e recursos extras de acompanhamento."
  },
  {
    icon: CircleHelp,
    question: "Por que meu resumo do dia aparece zerado?",
    answer:
      "O resumo mostra dados reais do dia atual. Se você ainda não finalizou um treino hoje, minutos, exercícios e calorias estimadas podem aparecer zerados."
  },
  {
    icon: ShieldCheck,
    question: "Meus dados ficam seguros?",
    answer:
      "Sim. Cada usuário acessa apenas os próprios dados, com autenticação pelo Supabase e regras de segurança no banco. Nunca compartilhe sua senha."
  }
];

const resources = [
  { label: "Tutoriais", description: "Aprenda a usar o app", icon: FileText, href: "/help?topic=tutoriais" },
  { label: "Vídeos", description: "Assista aos tutoriais", icon: PlayCircle, href: "/exercises" },
  { label: "Dicas", description: "Dicas para seus treinos", icon: Lightbulb, href: "/help?topic=dicas" },
  { label: "Sugestões", description: "Envie sua ideia para o app", icon: MessageSquare, href: "mailto:suporte@hypertro.app?subject=Sugestao%20para%20o%20Hypertro" }
];

export function HelpClient() {
  const [query, setQuery] = useState("");
  const [openQuestion, setOpenQuestion] = useState(faqs[0].question);
  const [showAll, setShowAll] = useState(false);

  const filteredFaqs = useMemo(() => {
    const normalizedQuery = normalizeText(query.trim());
    const list = normalizedQuery
      ? faqs.filter((faq) => normalizeText(`${faq.question} ${faq.answer}`).includes(normalizedQuery))
      : faqs;
    return showAll ? list : list.slice(0, 4);
  }, [query, showAll]);

  return (
    <div className="mx-auto grid max-w-3xl gap-6 pb-4">
      <header className="pt-1">
        <Link
          href="/home"
          aria-label="Voltar"
          className="mb-7 grid size-10 place-items-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10 active:scale-95"
        >
          <ArrowLeft size={22} />
        </Link>
        <h1 className="text-[2rem] font-black leading-tight tracking-tight">Ajuda e suporte</h1>
        <p className="mt-2 text-base leading-6 text-[var(--muted)]">Como podemos te ajudar hoje?</p>

        <label className="mt-6 flex min-h-14 items-center gap-3 rounded-[18px] border border-[var(--border)] bg-white/5 px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition focus-within:border-[var(--border-strong)] focus-within:ring-2 focus-within:ring-[rgba(125,224,71,0.12)]">
          <Search size={23} className="shrink-0 text-white/85" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por dúvidas, temas ou palavras-chave..."
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[var(--muted)]"
          />
        </label>
      </header>

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-black">Dúvidas frequentes</h2>
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className="text-sm font-black text-[var(--primary)] transition hover:text-[var(--primary-strong)]"
          >
            {showAll ? "Ver menos" : "Ver todas"}
          </button>
        </div>

        <div className="grid overflow-hidden rounded-[22px] border border-[var(--border)] bg-white/[0.035]">
          {filteredFaqs.length ? (
            filteredFaqs.map((faq) => {
              const Icon = faq.icon;
              const isOpen = openQuestion === faq.question;
              return (
                <button
                  key={faq.question}
                  type="button"
                  onClick={() => setOpenQuestion(isOpen ? "" : faq.question)}
                  className={cn(
                    "grid gap-3 border-b border-white/8 px-4 py-4 text-left transition last:border-b-0 hover:bg-white/[0.035]",
                    isOpen && "bg-[rgba(125,224,71,0.06)]"
                  )}
                >
                  <span className="flex items-center gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[rgba(125,224,71,0.12)] text-[var(--primary)]">
                      <Icon size={23} />
                    </span>
                    <span className="min-w-0 flex-1 text-sm font-black text-white sm:text-base">{faq.question}</span>
                    <ChevronRight className={cn("shrink-0 text-white transition", isOpen && "rotate-90 text-[var(--primary)]")} size={22} />
                  </span>
                  {isOpen ? <span className="pl-14 text-sm leading-6 text-[var(--muted)]">{faq.answer}</span> : null}
                </button>
              );
            })
          ) : (
            <div className="px-4 py-7 text-center text-sm text-[var(--muted)]">Nenhuma dúvida encontrada para essa busca.</div>
          )}
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-black">Fale com a gente</h2>
        <div className="grid gap-3">
          <ContactCard
            title="Abrir chamado"
            description="Envie sua dúvida ou problema que nossa equipe irá te responder."
            icon={Headphones}
            href="mailto:suporte@hypertro.app?subject=Suporte%20Hypertro"
          />
          <ContactCard
            title="WhatsApp"
            description="Fale com a nossa equipe pelo WhatsApp."
            icon={PhoneCall}
            href="https://wa.me/?text=Olá,%20preciso%20de%20ajuda%20com%20o%20Hypertro."
          />
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-black">Outros recursos</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {resources.map((resource) => {
            const Icon = resource.icon;
            return (
              <Link
                key={resource.label}
                href={resource.href}
                className="grid min-h-36 justify-items-center rounded-[18px] border border-[var(--border)] bg-white/[0.035] px-3 py-5 text-center transition hover:border-[var(--border-strong)] hover:bg-[rgba(125,224,71,0.06)] active:scale-[0.99]"
              >
                <Icon size={32} className="text-[var(--primary)]" />
                <strong className="mt-3 text-sm font-black">{resource.label}</strong>
                <span className="mt-1 text-xs leading-5 text-[var(--muted)]">{resource.description}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="flex items-center justify-center gap-2 rounded-[18px] border border-[var(--border)] bg-white/[0.035] px-4 py-3 text-center text-sm text-[var(--muted)]">
        <Info size={18} className="shrink-0 text-[var(--primary)]" />
        <span>Tempo médio de resposta: até 24h úteis</span>
      </footer>
    </div>
  );
}

function ContactCard({
  title,
  description,
  icon: Icon,
  href
}: {
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  href: string;
}) {
  return (
    <Link
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel={href.startsWith("http") ? "noreferrer" : undefined}
      className="group flex items-center gap-4 rounded-[22px] border border-[var(--border)] bg-white/[0.035] p-4 transition hover:border-[var(--border-strong)] hover:bg-white/[0.055] active:scale-[0.99]"
    >
      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-black">{title}</h3>
        <p className="mt-2 max-w-[17rem] text-sm leading-6 text-[var(--muted)]">{description}</p>
      </div>
      <span className="grid size-16 shrink-0 place-items-center rounded-full border border-white/8 bg-white/7 text-[var(--primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <Icon size={31} />
      </span>
      <ChevronRight size={22} className="shrink-0 text-white transition group-hover:text-[var(--primary)]" />
    </Link>
  );
}
