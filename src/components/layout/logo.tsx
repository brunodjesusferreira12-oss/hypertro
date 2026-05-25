import { Dumbbell } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-11 place-items-center rounded-[1rem] bg-[var(--primary)] text-black shadow-[0_0_24px_rgba(125,224,71,0.32)]">
        <Dumbbell size={24} strokeWidth={3} />
      </div>
      {!compact ? (
        <div>
          <div className="text-2xl font-black tracking-tight">
            Hyper<span className="text-[var(--primary)]">tro</span>
          </div>
          <p className="text-xs font-medium text-[var(--muted)]">Seu treino, sua evolucao.</p>
        </div>
      ) : null}
    </div>
  );
}
