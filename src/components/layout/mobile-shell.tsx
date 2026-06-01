"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Dumbbell, Goal, Home, LineChart, Plus, Ruler, UserRound, X } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/home", label: "Inicio", icon: Home },
  { href: "/workouts", label: "Treinos", icon: Dumbbell },
  { href: "/statistics", label: "Estatísticas", icon: BarChart3 },
  { href: "/profile", label: "Perfil", icon: UserRound }
];

const quickActions = [
  { href: "/workouts/new", label: "Novo treino", icon: Dumbbell },
  { href: "/exercises/new", label: "Novo exercício", icon: Goal },
  { href: "/goals/new", label: "Nova meta", icon: LineChart },
  { href: "/profile#medidas", label: "Registro corporal", icon: Ruler }
];

export function MobileShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isTrainingSession = pathname.includes("/session");

  return (
    <div className={cn("mx-auto min-h-screen w-full", isTrainingSession ? "max-w-md" : "max-w-5xl")}>
      <main className={cn("min-h-screen px-3.5 pt-[max(1rem,env(safe-area-inset-top))]", isTrainingSession ? "pb-0" : "pb-28 sm:px-5 lg:px-7")}>{children}</main>

      {open && !isTrainingSession ? (
        <div className="fixed inset-x-0 bottom-24 z-40 mx-auto w-full max-w-md px-4">
          <div className="glass-card rounded-[22px] p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between px-1">
              <strong className="text-sm">Ações rápidas</strong>
              <button
                aria-label="Fechar ações rápidas"
                className="grid size-8 place-items-center rounded-full bg-white/5 text-[var(--muted)]"
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-2">
              {quickActions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-white/5 px-3 py-2.5 text-sm font-bold text-white"
                >
                  <span className="grid size-9 place-items-center rounded-lg bg-[rgba(125,224,71,0.15)] text-[var(--primary)]">
                    <action.icon size={18} />
                  </span>
                  {action.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {!isTrainingSession ? (
        <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#071016]/97 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-lg">
          <div className="mx-auto grid max-w-md grid-cols-5 items-end gap-1">
            {navItems.slice(0, 2).map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} />
            ))}
            <button
              aria-label="Abrir ações rápidas"
              onClick={() => setOpen((value) => !value)}
              className="mx-auto grid size-14 place-items-center rounded-full border border-[rgba(125,224,71,0.35)] bg-[rgba(125,224,71,0.16)] text-black shadow-[0_0_28px_rgba(125,224,71,0.22)]"
            >
              <span className="grid size-10 place-items-center rounded-full bg-[var(--primary)]">
                <Plus size={25} strokeWidth={3} />
              </span>
            </button>
            {navItems.slice(2).map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        </nav>
      ) : null}
    </div>
  );
}

function NavLink({
  item,
  pathname
}: {
  item: (typeof navItems)[number];
  pathname: string;
}) {
  const profileRoutes = ["/profile", "/personal-trainer", "/plans", "/help", "/privacy"];
  const active = pathname.startsWith(item.href) || (item.href === "/profile" && profileRoutes.some((route) => pathname.startsWith(route)));
  return (
    <Link
      href={item.href}
      className={cn(
        "grid justify-items-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold text-[var(--muted)] transition",
        active && "text-[var(--primary)]"
      )}
    >
      <item.icon size={22} strokeWidth={active ? 3 : 2.4} />
      <span>{item.label}</span>
    </Link>
  );
}
