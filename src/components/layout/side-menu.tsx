"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  ChevronRight,
  ClipboardList,
  Dumbbell,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  Ruler,
  Settings,
  ShieldCheck,
  Target,
  X
} from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

const primaryItems = [
  { href: "/home", label: "Inicio", icon: Home },
  { href: "/workouts", label: "Treinos", icon: Dumbbell },
  { href: "/exercises", label: "Exercícios", icon: Activity },
  { href: "/goals", label: "Metas", icon: Target },
  { href: "/statistics", label: "Estatísticas", icon: BarChart3 }
];

const generalItems = [
  { href: "/exercises", label: "Biblioteca de exercícios", icon: BookOpen },
  { href: "/statistics", label: "Historico de treinos", icon: ClipboardList },
  { href: "/profile#medidas", label: "Evolução corporal", icon: Ruler }
];

const settingsItems = [
  { href: "/profile#configuracoes", label: "Configurações", icon: Settings },
  { href: "/profile#configuracoes", label: "Notificações", icon: Bell },
  { href: "/profile", label: "Ajuda e suporte", icon: HelpCircle },
  { href: "/profile", label: "Privacidade", icon: ShieldCheck }
];

export function SideMenu({
  profileName,
  email,
  avatarUrl
}: {
  profileName: string;
  email: string;
  avatarUrl: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await createClient().auth.signOut();
    setOpen(false);
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <button
        aria-label="Abrir menu lateral"
        className="grid size-10 place-items-center rounded-xl text-white transition hover:bg-white/5"
        onClick={() => setOpen(true)}
      >
        <Menu size={27} />
      </button>

      {open ? (
        <div className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-[2px]" onClick={() => setOpen(false)}>
          <aside
            className="h-full w-[86vw] max-w-[390px] overflow-y-auto border-r border-white/10 bg-[#071016]/98 px-6 pb-8 pt-7 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              aria-label="Fechar menu lateral"
              className="mb-9 grid size-10 place-items-center rounded-xl text-white transition hover:bg-white/5"
              onClick={() => setOpen(false)}
            >
              <X size={30} />
            </button>

            <Link href="/profile" onClick={() => setOpen(false)} className="mb-10 flex items-center gap-4">
              <img
                src={avatarUrl}
                alt={profileName}
                loading="lazy"
                decoding="async"
                className="size-[74px] rounded-full object-cover ring-1 ring-white/10"
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl font-black leading-tight">{profileName}</h2>
                <p className="truncate text-xs text-[var(--muted)]">{email}</p>
                <span className="mt-1.5 inline-flex items-center gap-1 text-sm font-black text-[var(--primary)]">
                  Ver perfil <ChevronRight size={17} />
                </span>
              </div>
            </Link>

            <MenuGroup label="Principal">
              {primaryItems.map((item) => (
                <MenuLink key={item.href} item={item} active={pathname === item.href} onClick={() => setOpen(false)} />
              ))}
            </MenuGroup>

            <MenuGroup label="Geral">
              {generalItems.map((item) => (
                <MenuLink key={`${item.href}-${item.label}`} item={item} active={pathname === item.href} onClick={() => setOpen(false)} />
              ))}
            </MenuGroup>

            <MenuGroup label="Configurações">
              {settingsItems.map((item) => (
                <MenuLink key={`${item.href}-${item.label}`} item={item} active={false} onClick={() => setOpen(false)} />
              ))}
            </MenuGroup>

            <button
              onClick={logout}
              className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-left font-black text-red-400 transition hover:bg-red-500/10"
            >
              <LogOut size={24} />
              Sair da conta
            </button>
          </aside>
        </div>
      ) : null}
    </>
  );
}

function MenuGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="mb-8 border-b border-white/10 pb-7 last:border-b-0">
      <p className="mb-3 text-xs font-black uppercase tracking-wide text-[var(--muted-strong)]">{label}</p>
      <div className="grid gap-2">{children}</div>
    </section>
  );
}

function MenuLink({
  item,
  active,
  onClick
}: {
  item: {
    href: string;
    label: string;
    icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  };
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-4 rounded-2xl px-3 py-3 text-base font-bold text-[var(--muted)] transition hover:bg-white/5 hover:text-white",
        active && "border border-[rgba(125,224,71,0.16)] bg-[rgba(125,224,71,0.12)] text-white"
      )}
    >
      <item.icon size={25} strokeWidth={active ? 2.8 : 2.3} className={active ? "text-[var(--primary)]" : undefined} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {active ? <ChevronRight size={18} className="text-[var(--primary)]" /> : null}
    </Link>
  );
}
