import { Dumbbell } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid size-12 place-items-center rounded-2xl bg-[var(--primary)] text-black shadow-[0_0_28px_rgba(125,224,71,0.35)]">
        <Dumbbell size={28} strokeWidth={3} />
      </div>
      {!compact ? (
        <div>
          <div className="text-3xl font-black tracking-tight">
            Hyper<span className="text-[var(--primary)]">tro</span>
          </div>
          <p className="text-sm font-medium text-[var(--muted)]">Seu treino, sua evolução.</p>
        </div>
      ) : null}
    </div>
  );
}
