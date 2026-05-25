import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  children: React.ReactNode;
}) {
  return (
    <section className={cn("glass-card premium-border rounded-[22px] p-4", className)} {...props}>
      {children}
    </section>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
};

export function Button({ className, variant = "primary", ...props }: ButtonProps) {
  const variants = {
    primary: "bg-[var(--primary)] text-black hover:bg-[var(--primary-strong)] green-glow",
    secondary: "border border-[var(--border)] bg-white/5 text-white hover:border-[var(--border-strong)]",
    ghost: "text-[var(--muted)] hover:bg-white/5 hover:text-white",
    danger: "border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20"
  };

  return (
    <button
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60",
        "active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(125,224,71,0.35)]",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "min-h-12 w-full rounded-xl border border-[var(--border)] bg-black/15 px-3.5 text-base text-white outline-none transition placeholder:text-[var(--muted-strong)] focus:border-[var(--border-strong)] focus:ring-2 focus:ring-[rgba(125,224,71,0.16)]",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "min-h-24 w-full resize-none rounded-xl border border-[var(--border)] bg-black/15 px-3.5 py-3 text-base text-white outline-none transition placeholder:text-[var(--muted-strong)] focus:border-[var(--border-strong)] focus:ring-2 focus:ring-[rgba(125,224,71,0.16)]",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "min-h-12 w-full rounded-xl border border-[var(--border)] bg-[#0b1218] px-3.5 text-base text-white outline-none transition focus:border-[var(--border-strong)] focus:ring-2 focus:ring-[rgba(125,224,71,0.16)]",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = "Select";

export function Field({
  label,
  error,
  children
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-[13px] font-semibold text-white">
      <span>{label}</span>
      {children}
      {error ? <span className="text-xs font-medium text-red-300">{error}</span> : null}
    </label>
  );
}

export function SectionTitle({
  title,
  action
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-4">
      <h2 className="text-lg font-black tracking-tight text-white">{title}</h2>
      {action}
    </div>
  );
}

export function Metric({
  label,
  value,
  icon,
  color = "var(--primary)"
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color?: string;
}) {
  return (
    <div className="grid justify-items-center gap-1.5 text-center">
      <div className="grid size-10 place-items-center rounded-full" style={{ backgroundColor: `${color}22`, color }}>
        {icon}
      </div>
      <strong className="text-2xl font-black leading-none text-white">{value}</strong>
      <span className="text-[11px] leading-tight text-[var(--muted)]">{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="grid gap-3 text-center">
      <h3 className="text-base font-black">{title}</h3>
      <p className="text-sm leading-6 text-[var(--muted)]">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </Card>
  );
}
