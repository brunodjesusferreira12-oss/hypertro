"use client";

import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, CalendarDays, Clock3, Dumbbell, Flame, HeartPulse, Info, Scale, Target, TrendingUp, Weight } from "lucide-react";
import { Card } from "@/components/ui";
import type { StatCard, StatsData } from "@/lib/data";
import { formatMuscleGroup } from "@/lib/utils";

type TabId = "overview" | "workouts" | "exercises" | "body";

const tabs: { id: TabId; label: string }[] = [
  { id: "overview", label: "Visão geral" },
  { id: "workouts", label: "Treinos" },
  { id: "exercises", label: "Exercícios" },
  { id: "body", label: "Corpo" }
];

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

const tabRoutes: Record<TabId, string> = {
  overview: "/statistics",
  workouts: "/statistics?tab=workouts",
  exercises: "/statistics?tab=exercises",
  body: "/statistics?tab=body"
};

export function StatsDashboard({ data, activeTab }: { data: StatsData; activeTab: string }) {
  const tab = tabs.some((item) => item.id === activeTab) ? (activeTab as TabId) : "overview";

  return (
    <div className="grid gap-3">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Estatísticas</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Acompanhe sua evolução</p>
        </div>
        <button
          type="button"
          aria-label="Filtrar período"
          className="grid size-11 place-items-center rounded-xl border border-[var(--border)] bg-white/5 transition hover:bg-white/10 active:scale-[0.98]"
        >
          <CalendarDays size={20} />
        </button>
      </header>

      <div className="grid grid-cols-4 rounded-xl border border-[var(--border)] bg-white/5 p-1">
        {tabs.map((item) => (
          <Link
            key={item.id}
            href={tabRoutes[item.id]}
            scroll={false}
            aria-pressed={tab === item.id}
            className={`grid min-h-10 place-items-center rounded-lg px-1 text-xs font-black transition ${
              tab === item.id ? "bg-white/7 text-[var(--primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]" : "text-[var(--muted)] hover:bg-white/5"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button type="button" className="rounded-xl border border-[var(--border)] bg-white/5 px-3 py-2 text-xs font-bold">
          Últimos 7 dias
        </button>
        <span className="flex items-center gap-2 text-xs text-[var(--muted)]">
          <CalendarDays size={15} /> período atual
        </span>
      </div>

      {tab === "overview" ? <OverviewView data={data} /> : null}
      {tab === "workouts" ? <WorkoutsView data={data} /> : null}
      {tab === "exercises" ? <ExercisesView data={data} /> : null}
      {tab === "body" ? <BodyView data={data} /> : null}
    </div>
  );
}

function OverviewView({ data }: { data: StatsData }) {
  return (
    <>
      <SummaryCards cards={data.cards} />
      <VolumeCard data={data} />
      <div className="grid gap-3 lg:grid-cols-2">
        <MuscleCard data={data} />
        <FrequencyCard data={data} />
      </div>
      <LoadEvolutionCard data={data} />
    </>
  );
}

function WorkoutsView({ data }: { data: StatsData }) {
  const workoutCard = data.cards.find((card) => card.label === "Treinos");
  const timeCard = data.cards.find((card) => card.label === "Tempo de treino");
  const kcalCard = data.cards.find((card) => card.label === "kcal");

  return (
    <>
      <div className="grid grid-cols-3 gap-2.5">
        <MiniStat icon={<Dumbbell size={18} />} label="Treinos" value={workoutCard?.value || "0"} color="#9b5cff" />
        <MiniStat icon={<Clock3 size={18} />} label="Tempo" value={timeCard?.value || "0m"} color="#3aa7ff" />
        <MiniStat icon={<Flame size={18} fill="currentColor" />} label="kcal" value={kcalCard?.value || "0"} color="#69d84f" />
      </div>

      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-black">
            Treinos por dia <Info size={18} className="text-[var(--muted)]" />
          </h2>
          <span className="rounded-xl bg-[rgba(125,224,71,0.12)] px-3 py-2 text-xs font-black text-[var(--primary)]">
            7 dias
          </span>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.weeklyTraining}>
              <CartesianGrid stroke="rgba(255,255,255,0.09)" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="day" stroke="#a7b0bd" />
              <YAxis allowDecimals={false} stroke="#a7b0bd" />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(155,92,255,0.08)" }} />
              <Bar dataKey="workouts" fill="#9b5cff" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <FrequencyCard data={data} />
    </>
  );
}

function ExercisesView({ data }: { data: StatsData }) {
  const exerciseCard = data.cards.find((card) => card.label === "Exercícios");

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <MiniStat icon={<Activity size={18} />} label="Exercícios feitos" value={exerciseCard?.value || "0"} color="#ff902e" />
        <MiniStat icon={<Weight size={18} />} label="Volume total" value={`${data.totalVolume.toLocaleString("pt-BR")} kg`} color="#69d84f" />
      </div>
      <VolumeCard data={data} />
      <MuscleCard data={data} />
      <LoadEvolutionCard data={data} />
    </>
  );
}

function BodyView({ data }: { data: StatsData }) {
  const body = data.body;
  const weightGoalProgress =
    body.currentWeightKg !== null && body.initialWeightKg !== null && body.desiredWeightKg !== null
      ? getProgress(body.initialWeightKg, body.currentWeightKg, body.desiredWeightKg)
      : 0;

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <MiniStat icon={<Scale size={18} />} label="Peso atual" value={formatNumber(body.currentWeightKg, "kg")} color="#69d84f" />
        <MiniStat icon={<HeartPulse size={18} />} label="IMC" value={body.bmi ? `${body.bmi} Normal` : "--"} color="#3aa7ff" />
        <MiniStat icon={<TrendingUp size={18} />} label="Evolução" value={formatSignedNumber(body.weightEvolutionKg, "kg")} color="#9b5cff" />
        <MiniStat icon={<Target size={18} />} label="Meta" value={body.goalTitle || "Não definida"} color="#ff902e" />
      </div>

      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">Evolução corporal</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {body.latestMeasurementDate ? `Último registro: ${new Intl.DateTimeFormat("pt-BR").format(new Date(body.latestMeasurementDate))}` : "Nenhum registro corporal ainda"}
            </p>
          </div>
          <span className="rounded-xl bg-[rgba(125,224,71,0.12)] px-3 py-2 text-xs font-black text-[var(--primary)]">
            {weightGoalProgress}%
          </span>
        </div>
        <div className="h-56">
          {body.measurements.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={body.measurements}>
                <CartesianGrid stroke="rgba(255,255,255,0.09)" strokeDasharray="4 4" />
                <XAxis dataKey="date" stroke="#a7b0bd" />
                <YAxis stroke="#a7b0bd" />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="weight" name="Peso" stroke="#69d84f" strokeWidth={4} dot={{ r: 5, fill: "#69d84f" }} />
                <Line type="monotone" dataKey="muscleMass" name="Massa muscular" stroke="#3aa7ff" strokeWidth={3} dot={{ r: 4, fill: "#3aa7ff" }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState title="Sem medidas registradas" description="Adicione um registro corporal pelo botão central para acompanhar peso, massa muscular e medidas." />
          )}
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-xl font-black">Medidas atuais</h2>
        <div className="grid gap-2">
          <BodyRow label="Peso inicial" value={formatNumber(body.initialWeightKg, "kg")} />
          <BodyRow label="Peso desejado" value={formatNumber(body.desiredWeightKg, "kg")} />
          <BodyRow label="Gordura corporal" value={formatNumber(body.bodyFatPercent, "%")} />
          <BodyRow label="Massa muscular" value={formatNumber(body.muscleMassKg, "kg")} />
          <BodyRow label="Pescoço" value={formatNumber(body.neckCm, "cm")} />
          <BodyRow label="Peito" value={formatNumber(body.chestCm, "cm")} />
          <BodyRow label="Cintura" value={formatNumber(body.waistCm, "cm")} />
          <BodyRow label="Quadril" value={formatNumber(body.hipsCm, "cm")} />
          <BodyRow label="Braço" value={formatNumber(body.armCm, "cm")} />
          <BodyRow label="Coxa" value={formatNumber(body.thighCm, "cm")} />
          <BodyRow label="Panturrilha" value={formatNumber(body.calfCm, "cm")} />
        </div>
      </Card>
    </>
  );
}

function SummaryCards({ cards }: { cards: StatCard[] }) {
  return (
    <Card>
      <h2 className="mb-4 text-xl font-black">Resumo da semana</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => {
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
  );
}

function VolumeCard({ data }: { data: StatsData }) {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-black">
          Volume de treino <Info size={18} className="text-[var(--muted)]" />
        </h2>
        <div className="grid grid-cols-2 rounded-xl border border-[var(--border)] bg-white/5 p-1 text-xs font-bold">
          <button type="button" className="rounded-lg bg-[rgba(125,224,71,0.12)] px-3 py-2 text-[var(--primary)]">
            Volume
          </button>
          <button type="button" className="px-3 py-2 text-[var(--muted)]">
            Carga
          </button>
        </div>
      </div>
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.weeklyVolume}>
            <CartesianGrid stroke="rgba(255,255,255,0.09)" strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="day" stroke="#a7b0bd" />
            <YAxis stroke="#a7b0bd" />
            <Tooltip cursor={{ fill: "rgba(125,224,71,0.08)" }} contentStyle={tooltipStyle} />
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
  );
}

function MuscleCard({ data }: { data: StatsData }) {
  return (
    <Card>
      <h2 className="mb-3 text-xl font-black">Grupo muscular</h2>
      {data.muscleVolume.length > 0 ? (
        <div className="grid items-center gap-3 sm:grid-cols-[1fr_1fr]">
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.muscleVolume} dataKey="value" innerRadius={58} outerRadius={92} paddingAngle={1}>
                  {data.muscleVolume.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid gap-3">
            {data.muscleVolume.map((muscle) => (
              <div key={muscle.name} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 text-[var(--muted)]">
                  <span className="size-3 rounded-full" style={{ backgroundColor: muscle.color }} />
                  {formatMuscleGroup(muscle.name)}
                </span>
                <strong>{muscle.percent}%</strong>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <EmptyChartState title="Sem grupos ainda" description="Finalize um treino para ver quais músculos você mais treinou." />
      )}
    </Card>
  );
}

function FrequencyCard({ data }: { data: StatsData }) {
  return (
    <Card>
      <h2 className="mb-4 text-xl font-black">Frequência</h2>
      <div className="grid gap-3 overflow-x-auto text-xs text-[var(--muted)]">
        <div className="grid min-w-[24rem] grid-cols-[7rem_repeat(7,1fr)] gap-2 text-center">
          <span />
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sab", "Dom"].map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        {data.frequency.map((row) => (
          <div key={row.label} className="grid min-w-[24rem] grid-cols-[7rem_repeat(7,1fr)] items-center gap-2">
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
  );
}

function LoadEvolutionCard({ data }: { data: StatsData }) {
  return (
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
        {data.loadEvolution.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.loadEvolution}>
              <CartesianGrid stroke="rgba(255,255,255,0.09)" strokeDasharray="4 4" />
              <XAxis dataKey="date" stroke="#a7b0bd" />
              <YAxis stroke="#a7b0bd" />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="weight" stroke="#69d84f" strokeWidth={4} dot={{ r: 6, fill: "#69d84f" }} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyChartState title="Sem cargas registradas" description="Registre carga nas séries para acompanhar evolução por exercício." />
        )}
      </div>
    </Card>
  );
}

function MiniStat({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <Card className="rounded-[18px] p-3">
      <div className="mb-3 grid size-9 place-items-center rounded-xl" style={{ color, backgroundColor: `${color}1f` }}>
        {icon}
      </div>
      <strong className="block truncate text-lg font-black">{value}</strong>
      <span className="text-[11px] text-[var(--muted)]">{label}</span>
    </Card>
  );
}

function BodyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-white/10 py-3 first:border-t-0">
      <span className="text-sm text-[var(--muted)]">{label}</span>
      <strong className="text-sm">{value}</strong>
    </div>
  );
}

function EmptyChartState({ title, description }: { title: string; description: string }) {
  return (
    <div className="grid h-full place-items-center rounded-2xl border border-dashed border-white/10 bg-black/10 p-5 text-center">
      <div>
        <p className="font-black">{title}</p>
        <p className="mt-2 max-w-sm text-xs leading-5 text-[var(--muted)]">{description}</p>
      </div>
    </div>
  );
}

function formatNumber(value: number | null, unit: string) {
  if (value === null || Number.isNaN(value)) return "--";
  return `${value.toLocaleString("pt-BR")} ${unit}`;
}

function formatSignedNumber(value: number | null, unit: string) {
  if (value === null || Number.isNaN(value)) return "--";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toLocaleString("pt-BR")} ${unit}`;
}

function getProgress(start: number, current: number, target: number) {
  const total = target - start;
  if (total === 0) return 100;
  return Math.max(0, Math.min(100, Math.round(((current - start) / total) * 100)));
}

const tooltipStyle = {
  background: "#0b1218",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: 16
};
