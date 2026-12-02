import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getStravaConfig, isStravaConfigured } from "@/lib/env";
import { REQUIRED_STRAVA_SCOPES } from "@/lib/strava-scopes";
import { createClient } from "@/lib/supabase/server";

const STRAVA_STATE_COOKIE = "hypertro_strava_state";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!isStravaConfigured()) {
    return NextResponse.redirect(new URL("/profile?strava=missing_config", request.url));
  }

  const { clientId } = getStravaConfig();
  const state = crypto.randomUUID();
  const redirectUri = new URL("/api/strava/callback", request.nextUrl.origin).toString();
  const authorizeUrl = new URL("https://www.strava.com/oauth/authorize");
  const forceApproval = request.nextUrl.searchParams.get("force") === "true";

  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("approval_prompt", forceApproval ? "force" : "auto");
  authorizeUrl.searchParams.set("scope", REQUIRED_STRAVA_SCOPES.join(","));
  authorizeUrl.searchParams.set("state", state);

  const cookieStore = await cookies();
  cookieStore.set(STRAVA_STATE_COOKIE, `${state}:${user.id}`, {
    httpOnly: true,
    maxAge: 10 * 60,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  });

  return NextResponse.redirect(authorizeUrl, 302);
}
