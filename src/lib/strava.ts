import "server-only";
import { readOwnStravaAccount, refreshOwnStravaCredentials } from "@/lib/strava-account-store";
import { getStravaConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { CompleteWorkoutSessionInput } from "@/lib/schemas";
import { hasStravaScope, STRAVA_WRITE_SCOPE } from "@/lib/strava-scopes";
import type { ConnectedAccount } from "@/lib/types";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

type StravaExportInput = {
  supabase: SupabaseServerClient;
  userId: string;
  sessionId: string;
  workoutId: string;
  startedAt: string;
  durationSeconds: number;
  sets: CompleteWorkoutSessionInput["sets"];
};

type StravaActivityResponse = {
  id?: number;
};

type StravaRefreshResponse = {
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
  expires_at?: number;
};

export type StravaExportResult =
  | { status: "skipped"; reason: "not_connected" | "missing_write_scope" | "missing_token" | "missing_config" }
  | { status: "exported"; activityId: string }
  | { status: "failed"; reason: string };

export async function exportWorkoutSessionToStrava(input: StravaExportInput): Promise<StravaExportResult> {
  const { clientId, clientSecret } = getStravaConfig();
  if (!clientId || !clientSecret) {
    return { status: "skipped", reason: "missing_config" };
  }

  const { account, ok } = await readOwnStravaAccount(input.supabase, input.userId);
  if (!ok) {
    await markSessionStravaError(input.supabase, input.userId, input.sessionId, "account_store_unavailable");
    return { status: "failed", reason: "account_store_unavailable" };
  }

  if (!account) {
    return { status: "skipped", reason: "not_connected" };
  }

  if (!hasStravaScope(account.scopes, STRAVA_WRITE_SCOPE)) {
    return { status: "skipped", reason: "missing_write_scope" };
  }

  const token = await getValidStravaToken(input.supabase, input.userId, account);
  if (!token.ok) {
    await markSessionStravaError(input.supabase, input.userId, input.sessionId, token.reason);
    return token.reason === "missing_token"
      ? { status: "skipped", reason: "missing_token" }
      : { status: "failed", reason: token.reason };
  }

  const description = await buildStravaDescription(input.supabase, input);
  const activityPayload = new URLSearchParams({
    name: await buildActivityName(input.supabase, input.userId, input.workoutId),
    sport_type: "WeightTraining",
    start_date_local: toStravaLocalDateTime(input.startedAt),
    elapsed_time: String(Math.max(60, input.durationSeconds)),
    description,
    trainer: "1",
    commute: "0"
  });

  try {
    const response = await fetch("https://www.strava.com/api/v3/activities", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        authorization: `Bearer ${token.accessToken}`,
        "content-type": "application/x-www-form-urlencoded"
      },
      body: activityPayload
    });

    if (!response.ok) {
      const reason = `create_activity_${response.status}`;
      await markSessionStravaError(input.supabase, input.userId, input.sessionId, reason);
      return { status: "failed", reason };
    }

    const activity = (await response.json()) as StravaActivityResponse;
    const activityId = activity.id ? String(activity.id) : "";
    if (!activityId) {
      await markSessionStravaError(input.supabase,input.userId,input.sessionId,"invalid_activity_ack");
      return {status:"failed",reason:"invalid_activity_ack"};
    }

    await input.supabase
      .from("workout_sessions")
      .update({
        strava_activity_id: activityId || null,
        strava_exported_at: new Date().toISOString(),
        strava_export_error: null
      })
      .eq("id", input.sessionId)
      .eq("user_id", input.userId);

    return { status: "exported", activityId };
  } catch {
    const reason = "strava_activity_request_failed";
    await markSessionStravaError(input.supabase, input.userId, input.sessionId, reason);
    return { status: "failed", reason };
  }
}

async function getValidStravaToken(
  supabase: SupabaseServerClient,
  userId: string,
  account: ConnectedAccount
): Promise<{ ok: true; accessToken: string } | { ok: false; reason: "missing_token" | "refresh_failed" }> {
  if (!account.access_token || !account.refresh_token) {
    return { ok: false, reason: "missing_token" };
  }

  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  const hasTimeLeft = expiresAt - Date.now() > 5 * 60 * 1000;

  if (hasTimeLeft) {
    return { ok: true, accessToken: account.access_token };
  }

  const { clientId, clientSecret } = getStravaConfig();
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "refresh_token",
    refresh_token: account.refresh_token
  });

  try {
    const response = await fetch("https://www.strava.com/oauth/token", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        "content-type": "application/x-www-form-urlencoded"
      },
      body
    });

    if (!response.ok) {
      return { ok: false, reason: "refresh_failed" };
    }

    const token = (await response.json()) as StravaRefreshResponse;

    if (!token.access_token) {
      return { ok: false, reason: "refresh_failed" };
    }

    const saved = await refreshOwnStravaCredentials(supabase, userId, account.id, account.updated_at, {
      access_token: token.access_token,
      refresh_token: token.refresh_token || account.refresh_token,
      token_type: token.token_type || account.token_type || "Bearer",
      expires_at: token.expires_at ? new Date(token.expires_at * 1000).toISOString() : account.expires_at
    });
    if (!saved) return { ok: false, reason: "refresh_failed" };

    return { ok: true, accessToken: token.access_token };
  } catch {
    return { ok: false, reason: "refresh_failed" };
  }
}

async function buildActivityName(supabase: SupabaseServerClient, userId: string, workoutId: string) {
  const { data } = await supabase
    .from("workouts")
    .select("name")
    .eq("id", workoutId)
    .eq("user_id", userId)
    .maybeSingle();

  const name = (data as { name?: string } | null)?.name || "Treino";

  return `Hypertro - ${name}`;
}

async function buildStravaDescription(supabase: SupabaseServerClient, input: StravaExportInput) {
  const exerciseIds = Array.from(new Set(input.sets.map((set) => set.exercise_id)));
  const { data: exercisesData } = await supabase
    .from("exercises")
    .select("id, name")
    .in("id", exerciseIds);

  const exercises = (exercisesData as Array<{ id: string; name: string }> | null) || [];
  const exerciseNames = new Map(exercises.map((exercise) => [exercise.id, exercise.name]));
  const grouped = new Map<string, CompleteWorkoutSessionInput["sets"]>();

  input.sets.forEach((set) => {
    const group = grouped.get(set.exercise_id) || [];
    group.push(set);
    grouped.set(set.exercise_id, group);
  });

  const totalVolume = input.sets.reduce((sum, set) => sum + (set.weight_kg || 0) * (set.reps || 0), 0);
  const minutes = Math.round(input.durationSeconds / 60);
  const lines = [
    "Treino registrado automaticamente pelo Hypertro.",
    `Duração: ${minutes} min`,
    `Séries concluídas: ${input.sets.length}`,
    totalVolume > 0 ? `Volume: ${Math.round(totalVolume).toLocaleString("pt-BR")} kg` : null,
    "",
    "Exercícios:"
  ].filter(Boolean) as string[];

  grouped.forEach((sets, exerciseId) => {
    const name = exerciseNames.get(exerciseId) || "Exercício";
    const summary = sets
      .map((set) => {
        const reps = set.reps ?? 0;
        const weight = set.weight_kg;
        return weight && weight > 0 ? `${weight}kg x ${reps}` : `${reps} reps`;
      })
      .join(", ");

    lines.push(`- ${name}: ${summary}`);
  });

  return lines.join("\n").slice(0, 1800);
}

async function markSessionStravaError(
  supabase: SupabaseServerClient,
  userId: string,
  sessionId: string,
  reason: string
) {
  await supabase
    .from("workout_sessions")
    .update({
      strava_export_error: reason.slice(0, 500)
    })
    .eq("id", sessionId)
    .eq("user_id", userId);
}

function toStravaLocalDateTime(value: string) {
  const date = new Date(value);
  const formatted = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(date);

  return formatted.replace(" ", "T");
}
