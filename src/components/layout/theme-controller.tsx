"use client";

import { useEffect } from "react";
import type { UserSettings } from "@/lib/types";

type ThemePreference = UserSettings["theme"];
type ResolvedTheme = "dark" | "light";

function resolveTheme(theme: ThemePreference): ResolvedTheme {
  if (theme !== "system") return theme;

  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme(theme: ThemePreference) {
  const resolvedTheme = resolveTheme(theme);
  const root = document.documentElement;
  const metaThemeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

  root.dataset.theme = resolvedTheme;
  root.dataset.themePreference = theme;
  root.style.colorScheme = resolvedTheme;
  metaThemeColor?.setAttribute("content", resolvedTheme === "light" ? "#f3f7ef" : "#071016");
}

export function ThemeController({ theme }: { theme: ThemePreference }) {
  useEffect(() => {
    applyTheme(theme);

    if (theme !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: light)");
    const handleChange = () => applyTheme(theme);
    media.addEventListener("change", handleChange);

    return () => media.removeEventListener("change", handleChange);
  }, [theme]);

  return null;
}

export function applyUserTheme(theme: ThemePreference) {
  if (typeof document === "undefined") return;
  applyTheme(theme);
}
