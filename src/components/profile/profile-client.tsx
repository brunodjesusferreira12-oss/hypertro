"use client";

import { useEffect, useState, useTransition } from "react";
import type { ChangeEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Activity,
  Bell,
  CalendarDays,
  Camera,
  ChevronRight,
  Dumbbell,
  Flame,
  Loader2,
  Link2,
  LogOut,
  Moon,
  Ruler,
  ShieldCheck,
  Star,
  Target,
  Timer,
  Unlink,
  UserRound,
  Weight
} from "lucide-react";
import { useForm } from "react-hook-form";
import {
  addBodyMeasurementAction,
  disconnectConnectedAccountAction,
  updateProfileAction,
  updateSettingsAction
} from "@/app/actions";
import { NotificationButton } from "@/components/layout/notification-button";
import { applyUserTheme } from "@/components/layout/theme-controller";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import {
  bodyMeasurementSchema,
  profileSchema,
  settingsSchema,
  type BodyMeasurementFormValues,
  type BodyMeasurementInput,
  type ProfileFormValues,
  type ProfileInput,
  type SettingsFormValues,
  type SettingsInput
} from "@/lib/schemas";
import { normalizeStravaScopes, STRAVA_WRITE_SCOPE } from "@/lib/strava-scopes";
import { createClient } from "@/lib/supabase/browser";
import type { BodyMeasurement, ConnectedAccount, Goal, Profile, UserSettings, WorkoutSession } from "@/lib/types";
import { formatDate, formatMinutes } from "@/lib/utils";

export function ProfileClient({
  profile,
  email,
  settings,
  sessions,
  goals,
  measurements,
  connectedAccounts
}: {
  profile: Profile;
  email: string;
  settings: UserSettings;
  sessions: WorkoutSession[];
  goals: Goal[];
  measurements: BodyMeasurement[];
  connectedAccounts: ConnectedAccount[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fallbackAvatarUrl = "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=260&q=80";
  const [message, setMessage] = useState<string | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState(profile.avatar_url || fallbackAvatarUrl);
  const [isAvatarUploading, setIsAvatarUploading] = useState(false);
  const [activePanel, setActivePanel] = useState<"editar-perfil" | "medidas" | "configuracoes" | null>(null);
  const [isPending, startTransition] = useTransition();
  const totalSeconds = sessions.reduce((sum, session) => sum + (session.duration_seconds || 0), 0) || 38 * 3600 + 45 * 60;
  const workoutsDone = sessions.length || 58;
  const streak = sessions.length ? Math.min(sessions.length, 45) : 45;
  const weightEvolution = ((profile.current_weight_kg || 0) - (profile.initial_weight_kg || 0)).toFixed(1);
  const bmi =
    profile.height_cm && profile.current_weight_kg
      ? (profile.current_weight_kg / Math.pow(profile.height_cm / 100, 2)).toFixed(1)
      : "24.7";
  const mainGoal = goals[0]?.title || profile.main_goal || "Ganhar massa muscular";
  const stravaAccount = connectedAccounts.find((account) => account.provider === "strava");
  const stravaScopes = normalizeStravaScopes(stravaAccount?.scopes);
  const stravaNeedsWriteScope = Boolean(stravaAccount && !stravaScopes.includes(STRAVA_WRITE_SCOPE));
  const stravaConnected = Boolean(stravaAccount && !stravaNeedsWriteScope);
  const stravaMessage = getStravaStatusMessage(searchParams.get("strava"));
  const latestMeasurement = measurements[0];

  const profileForm = useForm<ProfileFormValues, unknown, ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile.full_name || "",
      avatar_url: profile.avatar_url || "",
      birth_date: profile.birth_date || "",
      sex: profile.sex || "male",
      activity_level: profile.activity_level || "moderate",
      height_cm: profile.height_cm || 178,
      current_weight_kg: profile.current_weight_kg || 78,
      initial_weight_kg: profile.initial_weight_kg || 82,
      desired_weight_kg: profile.desired_weight_kg || 75,
      main_goal: profile.main_goal || "Ganhar massa muscular",
      primary_goal: profile.primary_goal || "muscle_gain",
      goal_deadline_months: profile.goal_deadline_months || 6
    }
  });
  const settingsForm = useForm<SettingsFormValues, unknown, SettingsInput>({
    resolver: zodResolver(settingsSchema),
    defaultValues: settings
  });

  const measurementForm = useForm<BodyMeasurementFormValues, unknown, BodyMeasurementInput>({
    resolver: zodResolver(bodyMeasurementSchema),
    defaultValues: {
      measured_at: new Date().toISOString().slice(0, 10),
      weight_kg: profile.current_weight_kg || 78,
      body_fat_percent: measurements[0]?.body_fat_percent || 0,
      muscle_mass_kg: measurements[0]?.muscle_mass_kg || 0,
      neck_cm: measurements[0]?.neck_cm || 0,
      chest_cm: measurements[0]?.chest_cm || 0,
      waist_cm: measurements[0]?.waist_cm || 0,
      hips_cm: measurements[0]?.hips_cm || 0,
      arm_cm: measurements[0]?.arm_cm || 0,
      thigh_cm: measurements[0]?.thigh_cm || 0,
      calf_cm: measurements[0]?.calf_cm || 0,
      notes: ""
    }
  });

  useEffect(() => {
    function syncPanelWithHash() {
      const hash = window.location.hash.replace("#", "");
      if (hash === "editar-perfil" || hash === "medidas" || hash === "configuracoes") {
        setActivePanel(hash);
      }
    }

    syncPanelWithHash();
    window.addEventListener("hashchange", syncPanelWithHash);
    return () => window.removeEventListener("hashchange", syncPanelWithHash);
  }, []);

  function submitProfile(values: ProfileInput) {
    startTransition(async () => {
      const result = await updateProfileAction(values);
      setMessage(result.message);
      if (result.ok) router.refresh();
    });
  }

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Escolha um arquivo de imagem válido.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("A imagem precisa ter no máximo 5MB.");
      return;
    }

    setIsAvatarUploading(true);
    setMessage(null);

    try {
      const supabase = createClient();
      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (!user) {
        setMessage("Sessão expirada. Entre novamente.");
        return;
      }

      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/avatar-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, {
        cacheControl: "3600",
        upsert: true
      });

      if (uploadError) {
        setMessage("Não consegui enviar a foto. Verifique se o bucket avatars foi criado no Supabase.");
        return;
      }

      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const publicUrl = `${data.publicUrl}?v=${Date.now()}`;
      profileForm.setValue("avatar_url", publicUrl, { shouldDirty: true, shouldValidate: true });
      setAvatarPreviewUrl(publicUrl);
      const parsedProfile = profileSchema.safeParse({
        ...profileForm.getValues(),
        avatar_url: publicUrl
      });

      if (!parsedProfile.success) {
        setMessage("Revise os dados do perfil antes de salvar a foto.");
        return;
      }

      const result = await updateProfileAction(parsedProfile.data);

      setMessage(result.message);
      if (result.ok) router.refresh();
    } finally {
      setIsAvatarUploading(false);
    }
  }

  function submitSettings(values: SettingsInput) {
    startTransition(async () => {
      const result = await updateSettingsAction(values);
      setMessage(result.message);
      if (result.ok) {
        applyUserTheme(values.theme);
        router.refresh();
      }
    });
  }

  function disconnectStrava() {
    startTransition(async () => {
      const result = await disconnectConnectedAccountAction("strava");
      setMessage(result.message);
      if (result.ok) router.refresh();
    });
  }

  function submitMeasurement(values: BodyMeasurementInput) {
    startTransition(async () => {
      const result = await addBodyMeasurementAction(values);
      setMessage(result.message);
      if (result.ok) router.refresh();
    });
  }

  async function logout() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="grid gap-3">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Perfil</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Gerencie suas informações e preferências</p>
        </div>
        <NotificationButton />
      </header>

      <Card className="flex items-center gap-3">
        <label className="group relative shrink-0 cursor-pointer" aria-label="Trocar foto de perfil">
          <img
            src={avatarPreviewUrl}
            alt={profile.full_name || "Perfil"}
            loading="eager"
            decoding="async"
            className="size-20 rounded-full object-cover ring-1 ring-white/10 transition group-hover:ring-[var(--primary)]"
          />
          <span className="absolute bottom-0.5 right-0.5 grid size-8 place-items-center rounded-full bg-[var(--primary)] text-black">
            {isAvatarUploading ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={isAvatarUploading}
            onChange={handleAvatarUpload}
          />
        </label>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-black">{profile.full_name}</h2>
            <span className="inline-flex items-center gap-1 rounded-xl bg-[rgba(125,224,71,0.18)] px-3 py-1 text-xs font-black text-[var(--primary)]">
              <Star size={14} fill="currentColor" /> Pro
            </span>
          </div>
          <p className="truncate text-sm text-[var(--muted)]">{email}</p>
          <p className="mt-2 flex items-center gap-2 text-xs text-[var(--muted)]">
            <CalendarDays size={17} /> Membro desde {formatDate(profile.created_at)}
          </p>
        </div>
      </Card>

      <Card>
        <h2 className="mb-5 text-lg font-black">Resumo pessoal</h2>
        <div className="grid grid-cols-4 gap-2 text-center">
          <ProfileMetric icon={<Flame />} value={String(streak)} label="dias seguidos" />
          <ProfileMetric icon={<Dumbbell />} value={String(workoutsDone)} label="treinos realizados" />
          <ProfileMetric icon={<Timer />} value={formatMinutes(totalSeconds)} label="tempo total" />
          <ProfileMetric icon={<Weight />} value={`${weightEvolution} kg`} label="evolução de peso" />
        </div>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-black">Estatísticas gerais</h2>
          <Link href="/statistics" className="text-sm font-black text-[var(--primary)]">
            Ver todas
          </Link>
        </div>
        <InfoRow icon={<CalendarDays />} label="Nascimento" value={profile.birth_date ? formatDate(profile.birth_date) : "Não informado"} />
        <InfoRow icon={<UserRound />} label="Sexo" value={formatSex(profile.sex)} />
        <InfoRow icon={<Activity />} label="Nível de atividade" value={formatActivityLevel(profile.activity_level)} />
        <InfoRow icon={<Weight />} label="Peso atual" value={`${profile.current_weight_kg || 78.3} kg`} />
        <InfoRow icon={<Ruler />} label="Altura" value={`${((profile.height_cm || 178) / 100).toFixed(2).replace(".", ",")} m`} />
        <InfoRow icon={<Weight />} label="Índice de massa corporal (IMC)" value={`${bmi} (Normal)`} highlight />
        <InfoRow icon={<Target />} label="Meta atual" value={mainGoal} />
        <InfoRow icon={<Weight />} label="Peso inicial" value={`${profile.initial_weight_kg || 82.5} kg`} />
        <InfoRow icon={<Target />} label="Peso desejado" value={`${profile.desired_weight_kg || 75} kg`} />
      </Card>

      <Card>
        <h2 className="mb-4 text-lg font-black">Preferências</h2>
        <InfoRow icon={<Ruler />} label="Unidades" value={`${settings.weight_unit}, ${settings.length_unit}`} href="#configuracoes" />
        <InfoRow icon={<Bell />} label="Lembretes" value={settings.reminders_enabled ? "Ativos" : "Desativados"} href="#configuracoes" />
        <InfoRow icon={<Bell />} label="Notificações" value={settings.notifications_enabled ? "Ativas" : "Desativadas"} href="#configuracoes" />
        <InfoRow icon={<Moon />} label="Tema" value={formatTheme(settings.theme)} href="#configuracoes" />
      </Card>

      <StravaConnectionCard
        account={stravaAccount}
        connected={stravaConnected}
        needsWriteScope={stravaNeedsWriteScope}
        isPending={isPending}
        onDisconnect={disconnectStrava}
      />

      <Card className="hidden">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black">Conexões</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">Sincronize cardio e atividades externas.</p>
          </div>
          <span className="rounded-full border border-[rgba(125,224,71,0.28)] bg-[rgba(125,224,71,0.12)] px-3 py-1 text-[11px] font-black text-[var(--primary)]">
            Beta
          </span>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
          <div className="flex items-start gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fc4c02]/15 text-[#fc4c02]">
              <Activity size={24} strokeWidth={2.8} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-black">Strava</h3>
                <span className={stravaAccount ? "text-xs font-black text-[var(--primary)]" : "text-xs font-bold text-[var(--muted)]"}>
                  {stravaNeedsWriteScope ? "Atualizar permissão" : stravaAccount ? "Conectado" : "Desconectado"}
                </span>
              </div>
              <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                {stravaAccount
                  ? `Conta vinculada${stravaAccount.display_name ? `: ${stravaAccount.display_name}` : ""}.`
                  : "Conecte para preparar importação de corrida, bike e cardio nas estatísticas."}
              </p>
              {stravaAccount ? (
                <p className="mt-1 text-[11px] leading-5 text-[var(--muted-strong)]">
                  Permissões: {stravaScopes.length > 0 ? stravaScopes.join(", ") : "não informadas"}
                </p>
              ) : null}
              {stravaNeedsWriteScope ? (
                <p className="mt-2 rounded-xl border border-[#fc4c02]/30 bg-[#fc4c02]/10 px-3 py-2 text-xs font-bold text-[#ffb199]">
                  Permissão activity:write pendente. Atualize para enviar treinos automaticamente.
                </p>
              ) : null}
              <div className="mt-3 flex gap-2">
                {stravaAccount ? (
                  <>
                    {stravaNeedsWriteScope ? (
                      <a
                        href="/api/strava/connect?force=true"
                        className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#fc4c02] px-3 text-xs font-black text-white shadow-[0_0_22px_rgba(252,76,2,0.22)]"
                      >
                        <Link2 size={16} /> Atualizar permissão
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={disconnectStrava}
                      disabled={isPending}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-black text-white transition hover:bg-white/10 disabled:opacity-60"
                    >
                      <Unlink size={16} /> Desconectar
                    </button>
                  </>
                ) : (
                  <a
                    href="/api/strava/connect"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#fc4c02] px-3 text-xs font-black text-white shadow-[0_0_22px_rgba(252,76,2,0.22)]"
                  >
                    <Link2 size={16} /> Conectar Strava
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-lg font-black">Conta</h2>
        <InfoRow icon={<UserRound />} label="Editar perfil" value="Nome, medidas e foto" href="#editar-perfil" />
        <InfoRow icon={<ShieldCheck />} label="Segurança" value="Senha e autenticação" />
        <InfoRow icon={<Star />} label="Planos" value="Pro" href="/plans" highlight />
        <button onClick={logout} className="flex w-full items-center gap-3 border-t border-white/10 py-3 text-left font-bold text-red-400">
          <LogOut /> Sair da conta
        </button>
      </Card>

      {message || stravaMessage ? (
        <p className="rounded-xl border border-[var(--border)] bg-white/5 p-3 text-xs text-[var(--muted)]">
          {message || stravaMessage}
        </p>
      ) : null}

      <div className="grid gap-3">
        <ProfileActionCard
          id="editar-perfil"
          icon={<UserRound size={24} />}
          title="Editar perfil"
          description="Atualize seus dados pessoais."
          summaryLabel="Nome"
          summaryValue={profile.full_name || "Não informado"}
          open={activePanel === "editar-perfil"}
          onToggle={() => setActivePanel(activePanel === "editar-perfil" ? null : "editar-perfil")}
        >
          <form onSubmit={profileForm.handleSubmit(submitProfile)} className="grid gap-3">
          <Field label="Nome" error={profileForm.formState.errors.full_name?.message}>
            <Input {...profileForm.register("full_name")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nascimento">
              <Input type="date" {...profileForm.register("birth_date")} />
            </Field>
            <Field label="Sexo">
              <Select {...profileForm.register("sex")}>
                <option value="male">Masculino</option>
                <option value="female">Feminino</option>
                <option value="other">Outro</option>
              </Select>
            </Field>
            <Field label="Atividade">
              <Select {...profileForm.register("activity_level")}>
                <option value="sedentary">Sedentário</option>
                <option value="light">Levemente ativo</option>
                <option value="moderate">Moderadamente ativo</option>
                <option value="active">Muito ativo</option>
                <option value="athlete">Atleta</option>
              </Select>
            </Field>
            <Field label="Altura (cm)">
              <Input type="number" {...profileForm.register("height_cm")} />
            </Field>
            <Field label="Peso atual (kg)">
              <Input type="number" step="0.1" {...profileForm.register("current_weight_kg")} />
            </Field>
            <Field label="Peso inicial (kg)">
              <Input type="number" step="0.1" {...profileForm.register("initial_weight_kg")} />
            </Field>
            <Field label="Peso desejado (kg)">
              <Input type="number" step="0.1" {...profileForm.register("desired_weight_kg")} />
            </Field>
          </div>
          <Field label="Meta principal">
            <Input {...profileForm.register("main_goal")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo de objetivo">
              <Select {...profileForm.register("primary_goal")}>
                <option value="muscle_gain">Ganho de massa</option>
                <option value="fat_loss">Perda de gordura</option>
                <option value="performance">Performance</option>
                <option value="wellness">Saúde e bem-estar</option>
                <option value="other">Outro</option>
              </Select>
            </Field>
            <Field label="Prazo (meses)">
              <Input type="number" {...profileForm.register("goal_deadline_months")} />
            </Field>
          </div>
          <Button disabled={isPending}>Salvar perfil</Button>
          </form>
        </ProfileActionCard>

        <ProfileActionCard
          id="medidas"
          icon={<Ruler size={24} />}
          title="Novo registro corporal"
          description="Adicione ou atualize suas medidas."
          summaryLabel="Peso"
          summaryValue={
            latestMeasurement?.weight_kg
              ? `${latestMeasurement.weight_kg} kg • ${formatDate(latestMeasurement.measured_at)}`
              : `${profile.current_weight_kg || 78} kg • pronto para atualizar`
          }
          open={activePanel === "medidas"}
          onToggle={() => setActivePanel(activePanel === "medidas" ? null : "medidas")}
        >
          <form onSubmit={measurementForm.handleSubmit(submitMeasurement)} className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Data">
              <Input type="date" {...measurementForm.register("measured_at")} />
            </Field>
            <Field label="Peso (kg)">
              <Input type="number" step="0.1" {...measurementForm.register("weight_kg")} />
            </Field>
            <Field label="Gordura (%)">
              <Input type="number" step="0.1" {...measurementForm.register("body_fat_percent")} />
            </Field>
            <Field label="Massa magra (kg)">
              <Input type="number" step="0.1" {...measurementForm.register("muscle_mass_kg")} />
            </Field>
            <Field label="Pescoço (cm)">
              <Input type="number" step="0.1" {...measurementForm.register("neck_cm")} />
            </Field>
            <Field label="Peito (cm)">
              <Input type="number" step="0.1" {...measurementForm.register("chest_cm")} />
            </Field>
            <Field label="Cintura (cm)">
              <Input type="number" step="0.1" {...measurementForm.register("waist_cm")} />
            </Field>
            <Field label="Quadril (cm)">
              <Input type="number" step="0.1" {...measurementForm.register("hips_cm")} />
            </Field>
            <Field label="Braço (cm)">
              <Input type="number" step="0.1" {...measurementForm.register("arm_cm")} />
            </Field>
            <Field label="Coxa (cm)">
              <Input type="number" step="0.1" {...measurementForm.register("thigh_cm")} />
            </Field>
            <Field label="Panturrilha (cm)">
              <Input type="number" step="0.1" {...measurementForm.register("calf_cm")} />
            </Field>
          </div>
          <Button disabled={isPending}>Salvar medida</Button>
          </form>
        </ProfileActionCard>

        <ProfileActionCard
          id="configuracoes"
          icon={<Moon size={24} />}
          title="Configurações"
          description="Personalize sua experiência no app."
          summaryLabel="Tema"
          summaryValue={`${formatTheme(settings.theme)} • Semana inicia: ${settings.week_starts_on === 1 ? "Segunda" : "Domingo"}`}
          open={activePanel === "configuracoes"}
          onToggle={() => setActivePanel(activePanel === "configuracoes" ? null : "configuracoes")}
        >
          <form onSubmit={settingsForm.handleSubmit(submitSettings)} className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Peso">
              <Select {...settingsForm.register("weight_unit")}>
                <option value="kg">kg</option>
                <option value="lb">lb</option>
              </Select>
            </Field>
            <Field label="Altura">
              <Select {...settingsForm.register("length_unit")}>
                <option value="cm">cm</option>
                <option value="in">in</option>
              </Select>
            </Field>
            <Field label="Tema">
              <Select {...settingsForm.register("theme")}>
                <option value="dark">Escuro</option>
                <option value="light">Claro</option>
                <option value="system">Sistema</option>
              </Select>
            </Field>
            <Field label="Semana inicia">
              <Select {...settingsForm.register("week_starts_on")}>
                <option value={0}>Domingo</option>
                <option value={1}>Segunda</option>
              </Select>
            </Field>
          </div>
          <label className="flex items-center gap-3 text-xs text-[var(--muted)]">
            <input type="checkbox" className="size-5 accent-[var(--primary)]" {...settingsForm.register("reminders_enabled")} />
            Lembretes ativos
          </label>
          <label className="flex items-center gap-3 text-xs text-[var(--muted)]">
            <input type="checkbox" className="size-5 accent-[var(--primary)]" {...settingsForm.register("notifications_enabled")} />
            Notificações ativas
          </label>
          <Button disabled={isPending}>Salvar preferências</Button>
          </form>
        </ProfileActionCard>
      </div>
    </div>
  );
}

function ProfileActionCard({
  id,
  icon,
  title,
  description,
  summaryLabel,
  summaryValue,
  open,
  onToggle,
  children
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  summaryLabel: string;
  summaryValue: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-24 p-0">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-4 px-4 py-4 text-left transition hover:bg-white/[0.025]"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[rgba(125,224,71,0.12)] text-[var(--primary)]">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block text-base font-black">{title}</strong>
          <span className="mt-1 block text-xs leading-5 text-[var(--muted)]">{description}</span>
        </span>
        <ChevronRight className={open ? "rotate-90 text-[var(--primary)] transition" : "text-[var(--primary)] transition"} size={22} />
      </button>

      <div className="mx-4 mb-4 rounded-2xl border border-white/8 bg-white/[0.035] px-4 py-3">
        <p className="text-xs text-[var(--muted)]">{summaryLabel}</p>
        <p className="mt-1 text-sm font-semibold text-white">{summaryValue}</p>
      </div>

      {open ? <div className="border-t border-white/8 px-4 py-4">{children}</div> : null}
    </Card>
  );
}

function StravaConnectionCard({
  account,
  connected,
  needsWriteScope,
  isPending,
  onDisconnect
}: {
  account?: ConnectedAccount;
  connected: boolean;
  needsWriteScope: boolean;
  isPending: boolean;
  onDisconnect: () => void;
}) {
  const connectHref = needsWriteScope ? "/api/strava/connect?force=true" : "/api/strava/connect";
  const description = connected
    ? `Conta conectada${account?.display_name ? `: ${account.display_name}` : ""}. Seus treinos finalizados podem ser enviados automaticamente.`
    : needsWriteScope
      ? "Atualize a permissão para sincronizar automaticamente seus treinos finalizados com o Strava."
      : "Conecte sua conta e sincronize automaticamente suas atividades e treinos com o Strava.";

  return (
    <section className="glass-card premium-border rounded-[28px] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[rgba(125,224,71,0.14)] text-[var(--primary)] shadow-[0_0_24px_rgba(125,224,71,0.14)]">
            <Activity size={25} strokeWidth={2.8} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[1.35rem] font-black leading-tight tracking-tight">Conexões</h2>
            <p className="mt-0.5 text-sm text-[var(--muted)]">Sincronize suas atividades</p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-[rgba(125,224,71,0.32)] bg-[rgba(125,224,71,0.13)] px-3 py-1 text-[11px] font-black text-[var(--primary)]">
          Beta
        </span>
      </div>

      <div className="mt-5 overflow-hidden rounded-[24px] border border-white/8 bg-[radial-gradient(circle_at_50%_4%,rgba(252,76,2,0.18),transparent_14rem),linear-gradient(145deg,rgba(24,28,34,0.9),rgba(5,12,17,0.94))] px-4 py-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_18px_44px_rgba(0,0,0,0.22)] sm:px-8">
        <div className="mx-auto grid max-w-[36rem] justify-items-center">
          <StravaLogo />
          <h3 className="mt-4 text-[2rem] font-black leading-none tracking-tight text-white sm:text-[2.35rem]">STRAVA</h3>
          <p className="mt-4 max-w-[27rem] text-sm leading-6 text-[var(--muted)] sm:text-base">{description}</p>

          {connected ? (
            <div className="mt-6 inline-flex items-center gap-2 rounded-2xl border border-[rgba(125,224,71,0.32)] bg-[rgba(125,224,71,0.12)] px-4 py-2 text-sm font-black text-[var(--primary)] shadow-[0_0_24px_rgba(125,224,71,0.12)]">
              <ShieldCheck size={18} /> Strava conectado
            </div>
          ) : (
            <a
              href={connectHref}
              className="mt-7 inline-flex min-h-[3.55rem] w-full max-w-[34rem] items-center justify-center gap-3 rounded-[18px] border border-[#ff8a1f] bg-[#fc4c02] px-5 text-base font-black text-white shadow-[0_0_38px_rgba(252,76,2,0.42)] transition hover:bg-[#ff5a14] active:scale-[0.99] sm:text-lg"
            >
              <Link2 size={24} strokeWidth={3} />
              {needsWriteScope ? "Atualizar permissão" : "Conectar com Strava"}
            </a>
          )}

          {needsWriteScope ? (
            <p className="mt-4 rounded-2xl border border-[#fc4c02]/30 bg-[#fc4c02]/10 px-3 py-2 text-xs font-bold text-[#ffb199]">
              Permissão activity:write pendente para envio automático de treinos.
            </p>
          ) : null}

          <p className="mt-5 flex max-w-[24rem] items-start justify-center gap-2 text-center text-xs leading-5 text-[var(--muted)]">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" />
            <span>Seus dados estão seguros. Nunca publicamos treinos sem sua permissão.</span>
          </p>

          {account ? (
            <button
              type="button"
              onClick={onDisconnect}
              disabled={isPending}
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 text-xs font-black text-white transition hover:bg-white/10 disabled:opacity-60"
            >
              <Unlink size={16} /> Desconectar
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function StravaLogo() {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="size-20 drop-shadow-[0_18px_42px_rgba(252,76,2,0.38)]"
    >
      <defs>
        <linearGradient id="strava-bg" x1="20" x2="100" y1="10" y2="110" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff6a00" />
          <stop offset="0.52" stopColor="#fc4c02" />
          <stop offset="1" stopColor="#f43b00" />
        </linearGradient>
        <radialGradient id="strava-highlight" cx="34" cy="22" r="82" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff8a1f" stopOpacity="0.9" />
          <stop offset="0.58" stopColor="#ff5a00" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ff5a00" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="strava-lower" x1="62" x2="92" y1="64" y2="104" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffc29f" />
          <stop offset="1" stopColor="#ff8a55" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="30" fill="url(#strava-bg)" />
      <rect width="120" height="120" rx="30" fill="url(#strava-highlight)" />
      <path fill="#fff" d="M60 18 94 82H74.2L60 54.6 45.8 82H26L60 18Z" />
      <path fill="url(#strava-lower)" d="M70.6 82H94L82.3 104.6 70.6 82Z" />
    </svg>
  );
}

function ProfileMetric({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="grid justify-items-center gap-2">
      <div className="text-[var(--primary)]">{icon}</div>
      <strong className="text-lg font-black">{value}</strong>
      <span className="text-xs text-[var(--muted)]">{label}</span>
    </div>
  );
}

function getStravaStatusMessage(status: string | null) {
  const messages: Record<string, string> = {
    connected: "Strava conectado com sucesso.",
    invalid_state: "Não foi possível validar a conexão com o Strava. Tente novamente.",
    missing_config: "Configure STRAVA_CLIENT_ID e STRAVA_CLIENT_SECRET para conectar o Strava.",
    token_error: "O Strava não retornou uma autorização válida. Tente novamente.",
    save_error: "Conexão autorizada, mas não consegui salvar no banco. Execute o SQL de connected_accounts."
  };

  return status ? messages[status] || null : null;
}

function formatTheme(theme: UserSettings["theme"]) {
  const labels = {
    dark: "Escuro",
    light: "Claro",
    system: "Sistema"
  };

  return labels[theme];
}

function formatSex(sex?: Profile["sex"]) {
  if (sex === "female") return "Feminino";
  if (sex === "other") return "Outro";
  if (sex === "male") return "Masculino";
  return "Não informado";
}

function formatActivityLevel(activity?: Profile["activity_level"]) {
  const labels = {
    sedentary: "Sedentário",
    light: "Levemente ativo",
    moderate: "Moderadamente ativo",
    active: "Muito ativo",
    athlete: "Atleta"
  };

  return activity ? labels[activity] : "Não informado";
}

function InfoRow({
  icon,
  label,
  value,
  highlight,
  href
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  highlight?: boolean;
  href?: string;
}) {
  const content = (
    <>
      <span className="text-[var(--primary)]">{icon}</span>
      <span className="min-w-0 flex-1 text-[var(--muted)]">{label}</span>
      <strong className={highlight ? "shrink-0 text-right text-[var(--primary)]" : "shrink-0 text-right text-white"}>{value}</strong>
      {href ? <ChevronRight size={18} className="shrink-0 text-white" /> : null}
    </>
  );
  const className =
    "flex items-center gap-3 border-t border-white/10 py-3 first:border-t-0 text-sm transition";

  if (href) {
    return (
      <Link href={href} className={`${className} rounded-xl hover:bg-white/5`}>
        {content}
      </Link>
    );
  }

  return <div className={className}>{content}</div>;
}
