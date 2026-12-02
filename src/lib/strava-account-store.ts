import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { createClient } from "@/lib/supabase/server";
import type { ConnectedAccount } from "@/lib/types";

type SessionClient = Awaited<ReturnType<typeof createClient>>;
type Credentials = Pick<ConnectedAccount, "access_token" | "refresh_token" | "token_type" | "expires_at">;
type ConnectionInput = Credentials & Pick<ConnectedAccount, "provider_user_id" | "display_name" | "avatar_url" | "scopes" | "provider_data">;

// Never export the privileged client. Every operation checks the authenticated
// identity against its expected owner and filters the target row explicitly.
async function ownStore(session: SessionClient, owner: string) {
  try {
    const { data: { user }, error } = await session.auth.getUser();
    if (error || !user || user.id !== owner) return null;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return null;
    return createSupabaseClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
    });
  } catch {
    return null;
  }
}

export async function readOwnStravaAccount(session: SessionClient, owner: string): Promise<{account: ConnectedAccount | null; ok: boolean}> {
  try {
    const store = await ownStore(session, owner);
    if (!store) return { account: null, ok: false };
    const { data, error } = await store.from("connected_accounts").select("*")
      .eq("user_id", owner).eq("provider", "strava").maybeSingle();
    return error ? { account: null, ok: false } : { account: data as ConnectedAccount | null, ok: true };
  } catch {
    return { account: null, ok: false };
  }
}

export async function saveOwnStravaAccount(session: SessionClient, owner: string, input: ConnectionInput): Promise<boolean> {
  try {
    const store = await ownStore(session, owner);
    if (!store) return false;
    const { error } = await store.from("connected_accounts").upsert({
      provider_user_id: input.provider_user_id, display_name: input.display_name,
      avatar_url: input.avatar_url, scopes: input.scopes,
      access_token: input.access_token, refresh_token: input.refresh_token,
      token_type: input.token_type, expires_at: input.expires_at,
      provider_data: input.provider_data, user_id: owner, provider: "strava"
    }, { onConflict: "user_id,provider" });
    return !error;
  } catch { return false; }
}

export async function refreshOwnStravaCredentials(session: SessionClient, owner: string, accountId: string, previousUpdatedAt: string, input: Credentials): Promise<boolean> {
  try {
    const store = await ownStore(session, owner);
    if (!store) return false;
    // Compare-and-set: do not overwrite a changed/reconnected account or revive
    // a connection removed while an external token refresh was running.
    const { data, error } = await store.from("connected_accounts").update({
      access_token: input.access_token, refresh_token: input.refresh_token,
      token_type: input.token_type, expires_at: input.expires_at
    }).eq("id", accountId).eq("user_id", owner).eq("provider", "strava")
      .eq("updated_at", previousUpdatedAt).select("id").maybeSingle();
    return !error && Boolean(data);
  } catch { return false; }
}

export async function deleteOwnStravaAccount(session: SessionClient, owner: string): Promise<boolean> {
  try {
    const store = await ownStore(session, owner);
    if (!store) return false;
    const { error } = await store.from("connected_accounts").delete().eq("user_id", owner).eq("provider", "strava");
    return !error;
  } catch { return false; }
}
