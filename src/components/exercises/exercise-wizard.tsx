"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Dumbbell, Heart, ImageIcon, Lightbulb, PlayCircle, Route } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { createExerciseAction, updateExerciseAction } from "@/app/actions";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { exerciseSchema, type ExerciseInput } from "@/lib/schemas";
import type { Exercise } from "@/lib/types";
import { cn, equipmentOptions, formatMuscleGroup, muscleGroups } from "@/lib/utils";

const steps = ["Informacoes", "Musculos", "Execucao", "Revisar"];

export function ExerciseWizard({
  initialData,
  mode = "create"
}: {
  initialData?: Exercise;
  mode?: "create" | "edit";
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const {
    control,
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<ExerciseInput>({
    resolver: zodResolver(exerciseSchema),
    defaultValues: {
      name: initialData?.name || "",
      primary_muscle: initialData?.primary_muscle || "",
      secondary_muscles: initialData?.secondary_muscles?.join(", ") || "",
      equipment: initialData?.equipment || "",
      exercise_type: initialData?.exercise_type || "strength",
      level: initialData?.level || "intermediate",
      mechanics: initialData?.mechanics || "Composto",
      description: initialData?.description || "",
      image_url: initialData?.image_url || "",
      video_url: initialData?.video_url || "",
      tips: initialData?.tips?.join("\n") || ""
    }
  });

  const watchedValues = useWatch({ control });
  const values = { ...initialData, ...watchedValues } as ExerciseInput;
  const selectedType = useWatch({ control, name: "exercise_type" });
  const typeOptions = useMemo(
    () => [
      { value: "strength", label: "Forca", icon: Dumbbell },
      { value: "cardio", label: "Cardio", icon: Heart },
      { value: "functional", label: "Funcional", icon: Route }
    ],
    []
  );

  async function onSubmit(data: ExerciseInput) {
    setLoading(true);
    setMessage(null);
    const result =
      mode === "edit" && initialData
        ? await updateExerciseAction(initialData.id, data)
        : await createExerciseAction(data);
    setLoading(false);
    setMessage(result.message);

    if (result.ok) {
      router.push("/exercises");
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      <div className="grid gap-4">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => router.back()} className="grid size-11 place-items-center rounded-xl bg-white/5">
            <ArrowLeft />
          </button>
          <div className="text-center">
            <h1 className="text-3xl font-black tracking-tight">{mode === "edit" ? "Editar Exercício" : "Novo Exercício"}</h1>
            <p className="text-[var(--muted)]">{mode === "edit" ? "Atualize os detalhes do exercício" : "Cadastre um novo exercício"}</p>
          </div>
          <span className="size-11" />
        </div>

        <div className="grid grid-cols-4 gap-2">
          {steps.map((label, index) => (
            <button key={label} type="button" onClick={() => setStep(index)} className="grid justify-items-center gap-2">
              <span
                className={cn(
                  "grid size-11 place-items-center rounded-full border border-white/10 bg-[#111922] text-sm font-black text-[var(--muted)]",
                  index <= step && "border-[var(--primary)] bg-[var(--primary)] text-black"
                )}
              >
                {index + 1}
              </span>
              <span className={cn("text-xs font-bold text-[var(--muted)]", index === step && "text-[var(--primary)]")}>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {step === 0 ? (
        <Card className="grid gap-4">
          <h2 className="text-xl font-black">Informações básicas</h2>
          <Field label="Nome do exercício *" error={errors.name?.message}>
            <Input placeholder="Ex: Supino reto com barra" {...register("name")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Grupo muscular principal *" error={errors.primary_muscle?.message}>
              <Select {...register("primary_muscle")}>
                <option value="">Selecione</option>
                {muscleGroups.map((muscle) => (
                  <option key={muscle} value={muscle}>
                    {formatMuscleGroup(muscle)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Equipamento" error={errors.equipment?.message}>
              <Select {...register("equipment")}>
                <option value="">Selecione</option>
                {equipmentOptions.map((equipment) => (
                  <option key={equipment} value={equipment}>
                    {equipment}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid gap-2">
            <span className="text-sm font-semibold">Tipo de exercício</span>
            <div className="grid grid-cols-3 gap-3">
              {typeOptions.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-white/5 text-sm font-bold text-[var(--muted)]",
                    selectedType === option.value && "border-[var(--primary)] bg-[rgba(125,224,71,0.12)] text-[var(--primary)]"
                  )}
                >
                  <input type="radio" value={option.value} className="sr-only" {...register("exercise_type")} />
                  <option.icon size={21} />
                  {option.label}
                </label>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nível" error={errors.level?.message}>
              <Select {...register("level")}>
                <option value="beginner">Iniciante</option>
                <option value="intermediate">Intermediário</option>
                <option value="advanced">Avançado</option>
              </Select>
            </Field>
            <Field label="Mecânica" error={errors.mechanics?.message}>
              <Select {...register("mechanics")}>
                <option value="Composto">Composto</option>
                <option value="Isolado">Isolado</option>
                <option value="Cardiorrespiratorio">Cardiorrespiratório</option>
              </Select>
            </Field>
          </div>
          <Field label="Descrição (opcional)" error={errors.description?.message}>
            <Textarea maxLength={200} placeholder="Breve descrição sobre o exercício..." {...register("description")} />
          </Field>
        </Card>
      ) : null}

      {step === 1 ? (
        <Card className="grid gap-4">
          <h2 className="text-xl font-black">Músculos trabalhados</h2>
          <Field label="Músculos secundários">
            <Textarea placeholder="Tríceps, ombros, abdômen..." {...register("secondary_muscles")} />
          </Field>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {muscleGroups.map((muscle) => (
              <div key={muscle} className="rounded-xl border border-[var(--border)] bg-white/5 p-3 text-center text-sm font-bold text-[var(--muted)]">
                {formatMuscleGroup(muscle)}
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {step === 2 ? (
        <div className="grid gap-4">
          <Card className="grid gap-4">
            <h2 className="text-xl font-black">Mídia do exercício</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Imagem">
                <div className="relative">
                  <ImageIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--primary)]" />
                  <Input className="pl-14" placeholder="https://..." {...register("image_url")} />
                </div>
              </Field>
              <Field label="Vídeo">
                <div className="relative">
                  <PlayCircle className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--primary)]" />
                  <Input className="pl-14" placeholder="https://..." {...register("video_url")} />
                </div>
              </Field>
            </div>
          </Card>
          <Card className="grid gap-4">
            <h2 className="text-xl font-black">Dicas de execução</h2>
            <Field label="Dicas rápidas">
              <Textarea placeholder={"Use uma dica por linha\nMantenha a coluna neutra\nControle a fase excêntrica"} {...register("tips")} />
            </Field>
          </Card>
        </div>
      ) : null}

      {step === 3 ? (
        <Card className="grid gap-4">
          <h2 className="text-xl font-black">Revisar exercício</h2>
          <div className="grid gap-3 text-sm text-[var(--muted)]">
            <ReviewLine label="Nome" value={values.name || "Não informado"} />
            <ReviewLine label="Grupo" value={formatMuscleGroup(values.primary_muscle) || "Não informado"} />
            <ReviewLine label="Equipamento" value={values.equipment || "Não informado"} />
            <ReviewLine label="Tipo" value={values.exercise_type || "Não informado"} />
            <ReviewLine label="Nível" value={values.level || "Não informado"} />
          </div>
          {values.image_url ? <img src={values.image_url} alt="" className="h-44 rounded-[20px] object-cover" /> : null}
        </Card>
      ) : null}

      <Card className="flex items-start gap-4">
        <Lightbulb className="mt-1 shrink-0 text-[var(--primary)]" />
        <div>
          <h3 className="font-black">Dicas rápidas</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-[var(--muted)]">
            <li>Use fotos ou vídeos de boa qualidade</li>
            <li>Mostre a execução correta do exercício</li>
            <li>Cadastre dicas que facilitem a execução nos treinos</li>
          </ul>
        </div>
      </Card>

      {message ? <p className="rounded-xl border border-[var(--border)] bg-white/5 p-3 text-sm text-[var(--muted)]">{message}</p> : null}

      <div className="grid grid-cols-2 gap-4">
        <Button type="button" variant="secondary" onClick={() => (step === 0 ? router.push("/exercises") : setStep((value) => value - 1))}>
          {step === 0 ? "Cancelar" : "Voltar"}
        </Button>
        {step < steps.length - 1 ? (
          <Button type="button" onClick={() => setStep((value) => value + 1)}>
            Próximo <ArrowRight size={20} />
          </Button>
        ) : (
          <Button type="submit" disabled={loading}>
            {loading ? "Salvando..." : "Salvar"}
          </Button>
        )}
      </div>
    </form>
  );
}

function ReviewLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-white/5 px-4 py-3">
      <span>{label}</span>
      <strong className="text-right text-white">{value}</strong>
    </div>
  );
}
