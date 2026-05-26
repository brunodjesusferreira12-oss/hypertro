export const REQUIRED_STRAVA_SCOPES = ["read", "activity:read_all", "activity:write"] as const;
export const STRAVA_WRITE_SCOPE = "activity:write";

export function normalizeStravaScopes(value: unknown): string[] {
  const scopes = new Set<string>();

  function collect(item: unknown) {
    if (!item) return;

    if (Array.isArray(item)) {
      item.forEach(collect);
      return;
    }

    if (typeof item !== "string") return;

    item
      .split(/[\s,]+/)
      .map((scope) => scope.trim())
      .filter(Boolean)
      .forEach((scope) => scopes.add(scope));
  }

  collect(value);
  return Array.from(scopes);
}

export function hasStravaScope(value: unknown, scope: string) {
  return normalizeStravaScopes(value).includes(scope);
}
