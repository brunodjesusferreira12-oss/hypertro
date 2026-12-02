import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { createClient } from "@/lib/supabase/server";
import type { CompleteWorkoutSessionInput } from "@/lib/schemas";
import { getTrainingExportConfig } from "@/lib/training-export/config";

type SessionClient = Awaited<ReturnType<typeof createClient>>;
type Result = { ok: true; sessionId: string; created: boolean } | { ok: false; rejected: boolean };

// Never expose this client or accept an owner from the browser.
// The SQL RPC is invoker-security and executable only by service_role.
export async function persistOwnWorkoutCompletion(
  session: SessionClient, owner: string, input: CompleteWorkoutSessionInput
): Promise<Result> {
  try {
    const { data: { user }, error: authError } = await session.auth.getUser();
    if (authError || !user || user.id !== owner) return { ok: false, rejected: false };
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return { ok: false, rejected: false };
    const server = createSupabaseClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
    });
    const { data, error } = await server.rpc("complete_workout_session_v1", {
      p_owner: user.id, p_request_id: input.request_id, p_workout_id: input.workout_id,
      p_started_at: input.started_at, p_ended_at: input.ended_at,
      p_duration_seconds: input.duration_seconds, p_sets: input.sets,
      p_export_allowed: getTrainingExportConfig()?.owner === user.id
    });
    if (error) return { ok: false, rejected: error.code === "22023" };
    const row = Array.isArray(data) && data.length === 1 ? data[0] : null;
    if (!row || typeof row.session_id !== "string" || typeof row.created !== "boolean") {
      return { ok: false, rejected: false };
    }
    return { ok: true, sessionId: row.session_id, created: row.created };
  } catch {
    return { ok: false, rejected: false };
  }
}
