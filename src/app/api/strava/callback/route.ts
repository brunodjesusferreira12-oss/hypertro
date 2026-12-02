import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getStravaConfig, isStravaConfigured } from "@/lib/env";
import { normalizeStravaScopes } from "@/lib/strava-scopes";
import { createClient } from "@/lib/supabase/server";
import { saveOwnStravaAccount } from "@/lib/strava-account-store";

const STRAVA_STATE_COOKIE = "hypertro_strava_state";

type StravaTokenResponse = {
  token_type?: string;
  expires_at?: number;
  refresh_token?: string;
  access_token?: string;
  scope?: string;
  athlete?: {
    id?: number;
    firstname?: string;
    lastname?: string;
    profile?: string;
    profile_medium?: string;
  };
};

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");
  const profileUrl = new URL("/profile", requestUrl.origin);
  const cookieStore = await cookies();
  const storedState = cookieStore.get(STRAVA_STATE_COOKIE)?.value;

  cookieStore.delete(STRAVA_STATE_COOKIE);

  if (!code || !state || !storedState) {
    profileUrl.searchParams.set("strava", "invalid_state");
    return NextResponse.redirect(profileUrl);
  }

  if (!isStravaConfigured()) {
    profileUrl.searchParams.set("strava", "missing_config");
    return NextResponse.redirect(profileUrl);
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", requestUrl.origin));
  }

  if (storedState !== `${state}:${user.id}`) {
    profileUrl.searchParams.set("strava", "invalid_state");
    return NextResponse.redirect(profileUrl);
  }

  const { clientId, clientSecret } = getStravaConfig();
  const tokenRequest = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code,
    grant_type: "authorization_code"
  });
  const tokenResponse = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded"
    },
    body: tokenRequest
  });

  if (!tokenResponse.ok) {
    profileUrl.searchParams.set("strava", "token_error");
    return NextResponse.redirect(profileUrl);
  }

  const token = (await tokenResponse.json()) as StravaTokenResponse;
  const athlete = token.athlete;
  const providerUserId = athlete?.id ? String(athlete.id) : null;

  if (!providerUserId || !token.access_token) {
    profileUrl.searchParams.set("strava", "token_error");
    return NextResponse.redirect(profileUrl);
  }

  const displayName = [athlete?.firstname, athlete?.lastname].filter(Boolean).join(" ") || "Atleta Strava";
  const grantedScopes = normalizeStravaScopes([requestUrl.searchParams.get("scope"), token.scope]);
  const saved = await saveOwnStravaAccount(supabase, user.id, {
      provider_user_id: providerUserId,
      display_name: displayName,
      avatar_url: athlete?.profile_medium || athlete?.profile || null,
      scopes: grantedScopes,
      access_token: token.access_token,
      refresh_token: token.refresh_token || null,
      token_type: token.token_type || "Bearer",
      expires_at: token.expires_at ? new Date(token.expires_at * 1000).toISOString() : null,
      provider_data: athlete || {}
  });

  profileUrl.searchParams.set("strava", saved ? "connected" : "save_error");
  return NextResponse.redirect(profileUrl);
}
