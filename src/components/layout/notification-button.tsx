"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, BellRing, CalendarDays, Settings, X } from "lucide-react";

type PermissionState = NotificationPermission | "unsupported";

export function NotificationButton() {
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState<PermissionState>(() => {
    if (typeof window === "undefined") return "default";
    if (!("Notification" in window)) return "unsupported";
    return window.Notification.permission;
  });

  async function requestPermission() {
    if (!("Notification" in window)) {
      setPermission("unsupported");
      return;
    }

    const result = await window.Notification.requestPermission();
    setPermission(result);
  }

  const permissionLabel =
    permission === "granted"
      ? "Notificações ativas no dispositivo"
      : permission === "denied"
        ? "Permissão bloqueada no navegador"
        : permission === "unsupported"
          ? "Navegador sem suporte a notificações"
          : "Permitir notificações no dispositivo";

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Abrir notificações"
        onClick={() => setOpen(true)}
        className="relative grid size-10 place-items-center rounded-xl bg-white/5 text-white transition active:scale-95 hover:bg-white/10"
      >
        <Bell size={20} />
        <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-[var(--primary)] shadow-[0_0_12px_rgba(125,224,71,0.7)]" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-[80] bg-black/45 px-4 pt-[max(4.75rem,env(safe-area-inset-top))] backdrop-blur-[2px]" onClick={() => setOpen(false)}>
          <section
            className="glass-card premium-border mx-auto w-full max-w-md rounded-[24px] p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-2xl bg-[rgba(125,224,71,0.15)] text-[var(--primary)]">
                  <BellRing size={22} />
                </span>
                <div>
                  <h2 className="text-lg font-black leading-tight">Notificações</h2>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">Alertas de treino e lembretes</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar notificações"
                onClick={() => setOpen(false)}
                className="grid size-9 place-items-center rounded-xl bg-white/5 text-[var(--muted)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-white/10 bg-black/15 p-3">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/5 text-[var(--primary)]">
                  <CalendarDays size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black">Nenhum alerta novo</h3>
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                    Seus próximos lembretes de treino vão aparecer aqui.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3 grid gap-2">
              {permission === "default" ? (
                <button
                  type="button"
                  onClick={requestPermission}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-black text-black green-glow"
                >
                  <Bell size={17} /> {permissionLabel}
                </button>
              ) : (
                <p className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center text-xs font-bold text-[var(--muted)]">
                  {permissionLabel}
                </p>
              )}

              <Link
                href="/profile#configuracoes"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 text-sm font-black text-white transition hover:bg-white/10"
              >
                <Settings size={17} /> Configurar lembretes
              </Link>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
