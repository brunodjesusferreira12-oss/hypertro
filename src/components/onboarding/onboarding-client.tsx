"use client";

import type * as React from "react";
import { forwardRef, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Dumbbell,
  Flame,
  HeartPulse,
  Info,
  Mars,
  MoreHorizontal,
  PersonStanding,
  Ruler,
  Scale,
  Sparkles,
  Target,
  UserRound,
  Venus
} from "lucide-react";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { completeOnboardingAction } from "@/app/actions";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { onboardingSchema, type OnboardingFormValues, type OnboardingInput } from "@/lib/schemas";
import type { ActivityLevel, PrimaryGoal, Profile, Sex } from "@/lib/types";
import { cn } from "@/lib/utils";

const steps = [
  { id: 1, label: "Dados pessoais", icon: UserRound },
  { id: 2, label: "Medidas", icon: Ruler },
  { id: 3, label: "Objetivos", icon: Target },
  { id: 4, label: "Concluir", icon: Check }
];

const sexOptions: { value: Sex; label: string; icon: React.ReactNode }[] = [
  { value: "male", label: "Masculino", icon: <Mars size={20} /> },
  { value: "female", label: "Feminino", icon: <Venus size={20} /> },
  { value: "other", label: "Outro", icon: <UserRound size={20} /> }
];

const objectiveOptions: Array<{
  value: PrimaryGoal;
  title: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}> = [
  {
    value: "muscle_gain",
    title: "Ganho de massa muscular",
    description: "Aumentar massa magra e fortalecer o corpo.",
    icon: <Dumbbell size={25} />,
    color: "var(--primary)"
  },
  {
    value: "fat_loss",
    title: "Perda de gordura",
    description: "Reduzir gordura corporal e definir o físico.",
    icon: <Flame size={25} fill="currentColor" />,
    color: "var(--warning)"
  },
  {
    value: "performance",
    title: "Melhora de performance",
    description: "Aumentar força, resistência e desempenho esportivo.",
    icon: <Activity size={25} />,
    color: "var(--info)"
  },
  {
    value: "wellness",
    title: "Saúde e bem-estar",
    description: "Melhorar qualidade de vida, disposição e hábitos saudáveis.",
    icon: <HeartPulse size={25} />,
    color: "var(--purple)"
  },
  {
    value: "other",
    title: "Outro",
    description: "Tenho outro objetivo.",
    icon: <MoreHorizontal size={25} />,
    color: "var(--muted)"
  }
];

const activityLabels: Record<ActivityLevel, string> = {
  sedentary: "Sedentário",
  light: "Levemente ativo",
  moderate: "Moderadamente ativo",
  active: "Muito ativo",
  athlete: "Atleta"
};

const goalDeadlines = [
  { value: "", label: "Selecione um prazo" },
  { value: "3", label: "3 meses" },
  { value: "6", label: "6 meses" },
  { value: "9", label: "9 meses" },
  { value: "12", label: "12 meses" }
];

type OnboardingForm = UseFormReturn<OnboardingFormValues, unknown, OnboardingInput>;

export function OnboardingClient({ profile, email }: { profile: Profile; email: string }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const form = useForm<OnboardingFormValues, unknown, OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      full_name: profile.full_name || email.split("@")[0] || "",
      birth_date: profile.birth_date || "",
      sex: profile.sex || "male",
      activity_level: profile.activity_level || "moderate",
      height_cm: profile.height_cm || 180,
      current_weight_kg: profile.current_weight_kg || 78.5,
      neck_cm: 38,
      chest_cm: 102,
      waist_cm: 82,
      hips_cm: 98,
      arm_cm: 34,
      thigh_cm: 58,
      calf_cm: 38,
      body_fat_percent: 15,
      muscle_mass_kg: 66.7,
      primary_goal: profile.primary_goal || "muscle_gain",
      goal_deadline_months: profile.goal_deadline_months || 6
    }
  });
  const watchedValues = useWatch({ control: form.control });
  const values = { ...form.getValues(), ...watchedValues } as OnboardingFormValues;
  const selectedGoal = objectiveOptions.find((option) => option.value === values.primary_goal) || objectiveOptions[0];
  const firstName = useMemo(() => (values.full_name || "Atleta").split(" ")[0], [values.full_name]);

  async function nextStep() {
    const valid =
      step === 1
        ? await form.trigger(["full_name", "birth_date", "sex", "activity_level", "height_cm", "current_weight_kg"])
        : step === 3
          ? await form.trigger(["primary_goal", "goal_deadline_months"])
          : true;

    if (valid) setStep((current) => Math.min(current + 1, 4));
  }

  function submit(values: OnboardingInput) {
    setMessage(null);
    startTransition(async () => {
      const result = await completeOnboardingAction(values);
      if (!result.ok) {
        setMessage(result.message);
        return;
      }

      router.push("/home");
      router.refresh();
    });
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} className="grid gap-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Voltar"
          onClick={() => (step > 1 ? setStep((current) => current - 1) : router.push("/signup"))}
          className="grid size-11 place-items-center rounded-full border border-white/10 bg-white/5 text-white transition active:scale-95"
        >
          <ArrowLeft size={22} />
        </button>
        {step === 1 ? (
          <div className="grid justify-items-center gap-2">
            <div className="relative h-10 w-16 text-[var(--primary)] drop-shadow-[0_0_18px_rgba(125,224,71,0.55)]" aria-hidden="true">
              <span className="absolute left-0 top-3 h-4 w-2 rounded-full bg-current" />
              <span className="absolute left-3 top-0 h-10 w-3 rounded-md bg-current" />
              <span className="absolute left-[1.7rem] top-[1.05rem] h-2.5 w-6 rounded-full bg-current" />
              <span className="absolute right-3 top-0 h-10 w-3 rounded-md bg-current" />
              <span className="absolute right-0 top-3 h-4 w-2 rounded-full bg-current" />
            </div>
            <strong className="text-sm font-black tracking-widest">HYPERTRO</strong>
          </div>
        ) : (
          <span className="text-sm font-black text-[var(--primary)]">Hypertro</span>
        )}
        <span className="size-11" />
      </div>

      <Stepper current={step} />

      {step === 1 ? <PersonalStep form={form} firstName={firstName} /> : null}
      {step === 2 ? <MeasuresStep form={form} /> : null}
      {step === 3 ? <GoalsStep form={form} selectedGoal={selectedGoal} /> : null}
      {step === 4 ? <ReviewStep values={values} firstName={firstName} selectedGoal={selectedGoal} setStep={setStep} /> : null}

      {message ? <p className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{message}</p> : null}

      <div className={cn("grid gap-3", step > 1 && "grid-cols-[0.72fr_1fr]")}>
        {step > 1 ? (
          <Button type="button" variant="secondary" className="min-h-14 rounded-[1.15rem] text-base font-black" onClick={() => setStep((current) => current - 1)}>
            Anterior
          </Button>
        ) : null}
        {step < 4 ? (
          <Button type="button" className="min-h-14 rounded-[1.15rem] text-base font-black" onClick={nextStep}>
            Próximo: {step === 1 ? "Medidas corporais" : step === 2 ? "Objetivos" : "Concluir"} <ArrowRight size={21} />
          </Button>
        ) : (
          <Button type="submit" className="min-h-14 rounded-[1.15rem] text-base font-black" disabled={isPending}>
            {isPending ? "Salvando..." : "Começar a treinar"} <ArrowRight size={21} />
          </Button>
        )}
      </div>
    </form>
  );
}

function PersonalStep({
  form,
  firstName
}: {
  form: OnboardingForm;
  firstName: string;
}) {
  const sex = useWatch({ control: form.control, name: "sex" });

  return (
    <>
      <section className="text-center">
        <h1 className="text-[2.35rem] font-black leading-tight tracking-tight">
          Seja bem-vindo, <span className="text-[var(--primary)]">{firstName}</span>!
        </h1>
        <p className="mx-auto mt-4 max-w-sm text-base leading-7 text-[var(--muted)]">
          Para personalizar sua experiência, precisamos de algumas informações sobre você.
        </p>
      </section>

      <Card className="grid gap-4 rounded-[28px] p-5">
        <div className="flex items-center gap-3">
          <UserRound className="text-[var(--primary)]" />
          <div>
            <h2 className="text-xl font-black">Dados pessoais</h2>
            <p className="text-sm text-[var(--muted)]">Informações básicas sobre você.</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome completo" error={form.formState.errors.full_name?.message}>
            <Input {...form.register("full_name")} />
          </Field>
          <Field label="Data de nascimento" error={form.formState.errors.birth_date?.message}>
            <Input type="date" {...form.register("birth_date")} />
          </Field>
        </div>

        <Field label="Sexo" error={form.formState.errors.sex?.message}>
          <div className="grid grid-cols-3 gap-2">
            {sexOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => form.setValue("sex", option.value, { shouldDirty: true, shouldValidate: true })}
                className={cn(
                  "flex min-h-14 items-center justify-center gap-2 rounded-xl border bg-white/5 text-sm font-bold text-[var(--muted)] transition",
                  sex === option.value ? "border-[var(--primary)] text-[var(--primary)] green-glow" : "border-[var(--border)]"
                )}
              >
                {option.icon}
                {option.label}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <MetricInput label="Altura" unit="cm" error={form.formState.errors.height_cm?.message} {...form.register("height_cm")} />
          <MetricInput label="Peso atual" unit="kg" error={form.formState.errors.current_weight_kg?.message} step="0.1" {...form.register("current_weight_kg")} />
          <Field label="Nível de atividade" error={form.formState.errors.activity_level?.message}>
            <Select {...form.register("activity_level")}>
              {Object.entries(activityLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Hint>Essas informações nos ajudam a calcular suas métricas e personalizar seus treinos e metas.</Hint>
      </Card>
    </>
  );
}

function MeasuresStep({ form }: { form: OnboardingForm }) {
  return (
    <>
      <section className="text-center">
        <h1 className="text-[2.35rem] font-black leading-tight tracking-tight">
          Quase lá! Agora, suas <span className="text-[var(--primary)]">medidas corporais.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-sm text-base leading-7 text-[var(--muted)]">
          Essas informações nos ajudam a acompanhar sua evolução com mais precisão.
        </p>
      </section>

      <Card className="grid gap-4 rounded-[28px] p-5">
        <div className="flex items-center gap-3">
          <Ruler className="text-[var(--primary)]" />
          <h2 className="text-xl font-black">Medidas principais</h2>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <MetricInput label="Altura" unit="cm" {...form.register("height_cm")} />
          <MetricInput label="Peso atual" unit="kg" step="0.1" {...form.register("current_weight_kg")} />
          <MetricInput label="Circ. do pescoço" unit="cm" step="0.1" {...form.register("neck_cm")} />
          <MetricInput label="Circ. do peito" unit="cm" step="0.1" {...form.register("chest_cm")} />
          <MetricInput label="Circ. da cintura" unit="cm" step="0.1" {...form.register("waist_cm")} />
          <MetricInput label="Circ. do quadril" unit="cm" step="0.1" {...form.register("hips_cm")} />
          <MetricInput label="Circ. do braço" unit="cm" helper="Contraído" step="0.1" {...form.register("arm_cm")} />
          <MetricInput label="Circ. da coxa" unit="cm" step="0.1" {...form.register("thigh_cm")} />
          <MetricInput label="Panturrilha" unit="cm" step="0.1" {...form.register("calf_cm")} />
        </div>
      </Card>

      <Card className="grid gap-4 rounded-[28px] p-5">
        <div className="flex items-center gap-3">
          <Scale className="text-[var(--primary)]" />
          <div>
            <h2 className="text-xl font-black">Composição corporal</h2>
            <p className="text-sm text-[var(--muted)]">Opcional, mas melhora a análise.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <MetricInput label="Percentual de gordura" unit="%" step="0.1" {...form.register("body_fat_percent")} />
          <MetricInput label="Massa magra" unit="kg" step="0.1" {...form.register("muscle_mass_kg")} />
        </div>
        <Hint>Você pode atualizar essas informações quando quiser na aba de perfil.</Hint>
      </Card>
    </>
  );
}

function GoalsStep({
  form,
  selectedGoal
}: {
  form: OnboardingForm;
  selectedGoal: (typeof objectiveOptions)[number];
}) {
  const currentGoal = useWatch({ control: form.control, name: "primary_goal" });

  return (
    <>
      <section className="text-center">
        <h1 className="text-[2.35rem] font-black leading-tight tracking-tight">
          Qual é o seu <span className="text-[var(--primary)]">objetivo</span>?
        </h1>
        <p className="mx-auto mt-4 max-w-sm text-base leading-7 text-[var(--muted)]">
          Isso nos ajuda a personalizar seu plano e acompanhar seus resultados.
        </p>
      </section>

      <div className="flex items-center gap-3">
        <Target className="text-[var(--primary)]" />
        <h2 className="text-lg font-black">Selecione seu principal objetivo</h2>
      </div>

      <div className="grid gap-3">
        {objectiveOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => form.setValue("primary_goal", option.value, { shouldDirty: true, shouldValidate: true })}
            className={cn(
              "flex items-center gap-4 rounded-[22px] border bg-white/5 p-4 text-left transition active:scale-[0.99]",
              currentGoal === option.value ? "border-[var(--primary)] green-glow" : "border-[var(--border)]"
            )}
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/5" style={{ color: option.color }}>
              {option.icon}
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-lg font-black">{option.title}</strong>
              <span className="mt-1 block text-sm leading-6 text-[var(--muted)]">{option.description}</span>
            </span>
            <span
              className={cn("grid size-8 place-items-center rounded-full border", currentGoal === option.value ? "border-[var(--primary)]" : "border-[var(--muted-strong)]")}
            >
              {currentGoal === option.value ? <span className="size-4 rounded-full bg-[var(--primary)]" /> : null}
            </span>
          </button>
        ))}
      </div>

      <Field label="Prazo (opcional)" error={form.formState.errors.goal_deadline_months?.message}>
        <Select {...form.register("goal_deadline_months")}>
          {goalDeadlines.map((deadline) => (
            <option key={deadline.value} value={deadline.value}>
              {deadline.label}
            </option>
          ))}
        </Select>
      </Field>

      <Hint>Você poderá ajustar seu objetivo a qualquer momento nas configurações.</Hint>
      <span className="sr-only">{selectedGoal.title}</span>
    </>
  );
}

function ReviewStep({
  values,
  firstName,
  selectedGoal,
  setStep
}: {
  values: OnboardingFormValues;
  firstName: string;
  selectedGoal: (typeof objectiveOptions)[number];
  setStep: (step: number) => void;
}) {
  return (
    <>
      <section className="text-center">
        <h1 className="text-[2.2rem] font-black leading-tight tracking-tight">
          Tudo pronto, <span className="text-[var(--primary)]">{firstName}</span>!
        </h1>
        <p className="mx-auto mt-4 max-w-sm text-base leading-7 text-[var(--muted)]">
          Confira um resumo das suas informações. Você poderá editá-las a qualquer momento.
        </p>
      </section>

      <Card className="grid gap-5 rounded-[28px] p-5">
        <ReviewSection icon={<UserRound />} title="Dados pessoais" onEdit={() => setStep(1)}>
          <ReviewValue label="Nome" value={values.full_name} />
          <ReviewValue label="Data de nascimento" value={formatBirthDate(values.birth_date)} />
          <ReviewValue label="Sexo" value={formatSex(values.sex)} />
        </ReviewSection>

        <ReviewSection icon={<Ruler />} title="Medidas corporais" onEdit={() => setStep(2)}>
          <ReviewValue label="Altura" value={formatMetric(values.height_cm, "cm")} />
          <ReviewValue label="Peso atual" value={formatMetric(values.current_weight_kg, "kg")} />
          <ReviewValue label="% de gordura" value={formatMetric(values.body_fat_percent, "%")} />
          <ReviewValue label="Massa magra" value={formatMetric(values.muscle_mass_kg, "kg")} />
          <ReviewValue label="Pescoço" value={formatMetric(values.neck_cm, "cm")} />
          <ReviewValue label="Peito" value={formatMetric(values.chest_cm, "cm")} />
          <ReviewValue label="Cintura" value={formatMetric(values.waist_cm, "cm")} />
          <ReviewValue label="Quadril" value={formatMetric(values.hips_cm, "cm")} />
          <ReviewValue label="Braço" value={formatMetric(values.arm_cm, "cm")} />
          <ReviewValue label="Coxa" value={formatMetric(values.thigh_cm, "cm")} />
          <ReviewValue label="Panturrilha" value={formatMetric(values.calf_cm, "cm")} />
        </ReviewSection>

        <ReviewSection icon={<Target />} title="Objetivo principal" onEdit={() => setStep(3)}>
          <div className="col-span-full flex items-center gap-4 rounded-2xl bg-white/5 p-3">
            <span className="grid size-14 place-items-center rounded-full bg-[rgba(125,224,71,0.12)] text-[var(--primary)]">
              {selectedGoal.icon}
            </span>
            <div className="min-w-0 flex-1">
              <strong className="block font-black">{selectedGoal.title}</strong>
              <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{selectedGoal.description}</p>
            </div>
            <div className="border-l border-white/10 pl-4 text-sm text-[var(--muted)]">
              <CalendarDays className="mb-1 text-[var(--primary)]" size={21} />
              Prazo
              <strong className="block text-white">{values.goal_deadline_months ? `${values.goal_deadline_months} meses` : "Livre"}</strong>
            </div>
          </div>
        </ReviewSection>
      </Card>

      <Card className="flex items-center gap-4 rounded-[24px] p-5">
        <Sparkles className="shrink-0 text-[var(--primary)]" size={34} />
        <p className="text-base leading-7 text-[var(--muted)]">
          Com essas informações, vamos personalizar seus treinos e <span className="font-black text-[var(--primary)]">acompanhar sua evolução</span>.
        </p>
      </Card>
    </>
  );
}

function Stepper({ current }: { current: number }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {steps.map((step, index) => {
        const Icon = step.icon;
        const complete = current > step.id;
        const active = current === step.id;
        return (
          <div key={step.id} className="relative grid justify-items-center gap-2">
            {index > 0 ? (
              <span className={cn("absolute right-1/2 top-6 h-px w-full border-t border-dashed", current > step.id - 1 ? "border-[var(--primary)]" : "border-white/18")} />
            ) : null}
            <span
              className={cn(
                "relative z-10 grid size-12 place-items-center rounded-full border bg-white/5 text-[var(--muted)]",
                active && "border-[var(--primary)] text-[var(--primary)] green-glow",
                complete && "border-[var(--primary)] bg-[var(--primary)] text-black"
              )}
            >
              {complete ? <Check size={22} strokeWidth={4} /> : active ? step.id : <Icon size={21} />}
            </span>
            <span className={cn("text-center text-[11px] font-bold leading-tight", active || complete ? "text-[var(--primary)]" : "text-[var(--muted)]")}>
              {step.id}. {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const MetricInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  unit: string;
  helper?: string;
  error?: string;
}>(({ label, unit, helper, error, ...props }, ref) => (
  <Field label={label} error={error}>
    <div className="relative">
      <Input ref={ref} type="number" inputMode="decimal" className="pr-14" {...props} />
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--muted)]">{unit}</span>
    </div>
    {helper ? <span className="-mt-1 text-[11px] text-[var(--muted)]">{helper}</span> : null}
  </Field>
));
MetricInput.displayName = "MetricInput";

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm leading-6 text-[var(--muted)]">
      <Info className="mt-0.5 shrink-0 text-[var(--primary)]" size={18} />
      <p>{children}</p>
    </div>
  );
}

function ReviewSection({
  icon,
  title,
  onEdit,
  children
}: {
  icon: React.ReactNode;
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-white/10 pt-5 first:border-t-0 first:pt-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-[var(--primary)]">{icon}</span>
          <h2 className="text-lg font-black">{title}</h2>
        </div>
        <button type="button" onClick={onEdit} className="text-sm font-black text-[var(--primary)]">
          Editar
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>
    </section>
  );
}

function ReviewValue({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="min-w-0 border-l border-white/10 pl-3 first:border-l-0 first:pl-0">
      <span className="block truncate text-xs text-[var(--muted)]">{label}</span>
      <strong className="mt-1 block truncate text-base font-semibold text-white">{value || "--"}</strong>
    </div>
  );
}

function formatMetric(value: unknown, unit: string) {
  if (value === "" || value === undefined || value === null) return "--";
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return "--";
  return `${numeric.toLocaleString("pt-BR")} ${unit}`;
}

function formatBirthDate(value?: string) {
  if (!value) return "--";
  return new Intl.DateTimeFormat("pt-BR").format(new Date(`${value}T00:00:00`));
}

function formatSex(value?: string) {
  if (value === "female") return "Feminino";
  if (value === "other") return "Outro";
  return "Masculino";
}
