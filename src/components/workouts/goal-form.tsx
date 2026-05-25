"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { createGoalAction, updateGoalAction } from "@/app/actions";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { goalSchema, type GoalFormValues, type GoalInput } from "@/lib/schemas";
import type { Goal } from "@/lib/types";

export function GoalForm({ initialData, mode = "create" }: { initialData?: Goal; mode?: "create" | "edit" }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<GoalFormValues, unknown, GoalInput>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      title: initialData?.title || "",
      goal_type: initialData?.goal_type || "muscle_mass",
      target_value: initialData?.target_value || 10,
      current_value: initialData?.current_value || 0,
      start_value: initialData?.start_value || 0,
      unit: initialData?.unit || "kg",
      due_date: initialData?.due_date || "",
      status: initialData?.status || "active"
    }
  });

  async function onSubmit(values: GoalInput) {
    setLoading(true);
    setMessage(null);
    const result = mode === "edit" && initialData ? await updateGoalAction(initialData.id, values) : await createGoalAction(values);
    setLoading(false);
    setMessage(result.message);
    if (result.ok) {
      router.push("/goals");
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5">
      <Card className="grid gap-5">
        <h2 className="text-2xl font-black">{mode === "edit" ? "Editar meta" : "Nova meta"}</h2>
        <Field label="Título" error={errors.title?.message}>
          <Input placeholder="Ganhar massa muscular" {...register("title")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo">
            <Select {...register("goal_type")}>
              <option value="weight">Peso</option>
              <option value="frequency">Frequência semanal</option>
              <option value="load">Carga em exercício</option>
              <option value="time">Tempo de treino</option>
              <option value="muscle_mass">Massa muscular</option>
            </Select>
          </Field>
          <Field label="Unidade">
            <Input placeholder="kg, treinos, min" {...register("unit")} />
          </Field>
          <Field label="Valor inicial">
            <Input type="number" step="0.1" {...register("start_value")} />
          </Field>
          <Field label="Valor atual">
            <Input type="number" step="0.1" {...register("current_value")} />
          </Field>
          <Field label="Valor alvo">
            <Input type="number" step="0.1" {...register("target_value")} />
          </Field>
          <Field label="Prazo final">
            <Input type="date" {...register("due_date")} />
          </Field>
          <Field label="Status">
            <Select {...register("status")}>
              <option value="active">Ativa</option>
              <option value="completed">Concluída</option>
              <option value="paused">Pausada</option>
              <option value="cancelled">Cancelada</option>
            </Select>
          </Field>
        </div>
      </Card>
      {message ? <p className="rounded-2xl border border-[var(--border)] bg-white/5 p-3 text-sm text-[var(--muted)]">{message}</p> : null}
      <div className="grid grid-cols-2 gap-4">
        <Button type="button" variant="secondary" onClick={() => router.push("/goals")}>
          Cancelar
        </Button>
        <Button disabled={loading}>{loading ? "Salvando..." : "Salvar meta"}</Button>
      </div>
    </form>
  );
}
