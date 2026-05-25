"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarDays, Clock3, Dumbbell, Flame, Info, Target } from "lucide-react";
import { Card } from "@/components/ui";
import type { StatsData } from "@/lib/data";

const tabs = ["Visão geral", "Treinos", "Exercícios", "Corpo"];
const cardIcons = {
  green: Flame,
  blue: Clock3,
  purple: Dumbbell,
  orange: Target
};
const cardColors = {
  green: "#69d84f",
  blue: "#3aa7ff",
  purple: "#9b5cff",
  orange: "#ff902e"
};

export function StatsDashboard({ data }: { data: StatsData }) {
  const [tab, setTab] = useState(tabs[0]);

  return (
    <div className="grid gap-3">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Estatísticas</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Acompanhe sua evolução</p>
        </div>
        <button className="grid size-11 place-items-center rounded-xl border border-[var(--border)] bg-white/5">
          <CalendarDays size={20} />
        </button>
      </header>

      <div className="grid grid-cols-4 rounded-xl border border-[var(--border)] bg-white/5 p-1">
        {tabs.map((item) => (
          <button
            key={item}
            onClick={() => setTab(item)}
            className={`min-h-10 rounded-lg text-xs font-black transition ${
              tab === item ? "bg-white/7 text-[var(--primary)]" : "text-[var(--muted)]"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button className="rounded-xl border border-[var(--border)] bg-white/5 px-3 py-2 text-xs font-bold">Últimos 7 dias</button>
        <span className="flex items-center gap-2 text-xs text-[var(--muted)]">
          <CalendarDays size={15} /> período atual
        </span>
      </div>

      <Card>
        <h2 className="mb-4 text-xl font-black">Resumo da semana</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {data.cards.map((card) => {
            const Icon = cardIcons[card.color];
            const color = cardColors[card.color];
            return (
              <div key={card.label} className="rounded-[20px] border p-3.5" style={{ borderColor: `${color}55`, backgroundColor: `${color}0d` }}>
                <Icon color={color} size={22} />
                <strong className="mt-4 block text-2xl font-black">{card.value}</strong>
                <span className="text-xs text-white">{card.label}</span>
                <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-[var(--muted)]">
                  <span style={{ color }}>{card.delta.split(" ")[0]}</span> {card.delta.replace(card.delta.split(" ")[0], "")}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-black">
            Volume de treino <Info size={18} className="text-[var(--muted)]" />
          </h2>
          <div className="grid grid-cols-2 rounded-xl border border-[var(--border)] bg-white/5 p-1 text-xs font-bold">
            <button className="rounded-lg bg-[rgba(125,224,71,0.12)] px-3 py-2 text-[var(--primary)]">Volume</button>
            <button className="px-3 py-2 text-[var(--muted)]">Carga</button>
          </div>
        </div>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.weeklyVolume}>
              <CartesianGrid stroke="rgba(255,255,255,0.09)" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="day" stroke="#a7b0bd" />
              <YAxis stroke="#a7b0bd" />
              <Tooltip
                cursor={{ fill: "rgba(125,224,71,0.08)" }}
                contentStyle={{ background: "#0b1218", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 16 }}
              />
              <Bar dataKey="volume" fill="#69d84f" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 border-t border-white/10 pt-4 text-xs text-[var(--muted)]">
          <strong className="text-[var(--primary)]">Total: {data.totalVolume.toLocaleString("pt-BR")} kg</strong>
          <span className="mx-3">|</span>
          Média: {data.averageVolume.toLocaleString("pt-BR")} kg/dia
        </div>
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-xl font-black">Grupo muscular</h2>
          <div className="grid items-center gap-3 sm:grid-cols-[1fr_1fr]">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.muscleVolume} dataKey="value" innerRadius={58} outerRadius={92} paddingAngle={1}>
                    {data.muscleVolume.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "#0b1218", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 16 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid gap-3">
              {data.muscleVolume.map((muscle) => (
                <div key={muscle.name} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 text-[var(--muted)]">
                    <span className="size-3 rounded-full" style={{ backgroundColor: muscle.color }} />
                    {muscle.name}
                  </span>
                  <strong>{muscle.percent}%</strong>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-xl font-black">Frequência</h2>
          <div className="grid gap-3 text-xs text-[var(--muted)]">
            <div className="grid grid-cols-[7rem_repeat(7,1fr)] gap-2 text-center">
              <span />
              {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            {data.frequency.map((row) => (
              <div key={row.label} className="grid grid-cols-[7rem_repeat(7,1fr)] items-center gap-2">
                <span>{row.label}</span>
                {row.days.map((value, index) => (
                  <span
                    key={`${row.label}-${index}`}
                    className="aspect-square rounded-md"
                    style={{ backgroundColor: value ? "#69d84f" : "rgba(105,216,79,0.16)", opacity: value ? 1 : 0.55 }}
                  />
                ))}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-black">
            Evolução de carga <Info size={18} className="text-[var(--muted)]" />
          </h2>
          <span className="rounded-xl border border-[var(--border)] bg-white/5 px-3 py-2 text-xs font-bold">
            {data.selectedExercise}
          </span>
        </div>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.loadEvolution}>
              <CartesianGrid stroke="rgba(255,255,255,0.09)" strokeDasharray="4 4" />
              <XAxis dataKey="date" stroke="#a7b0bd" />
              <YAxis stroke="#a7b0bd" />
              <Tooltip contentStyle={{ background: "#0b1218", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 16 }} />
              <Line type="monotone" dataKey="weight" stroke="#69d84f" strokeWidth={4} dot={{ r: 6, fill: "#69d84f" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
