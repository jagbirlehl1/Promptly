const STORAGE_KEY = "promptly:theme";

export type ThemePreference = "light" | "dark" | "system";

export function getStoredTheme(): ThemePreference {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "dark" || v === "light" || v === "system") return v;
  } catch {
    /* ignore */
  }
  return "light";
}

function resolvedTheme(pref: ThemePreference): "light" | "dark" {
  if (pref === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return pref;
}

/** Apply resolved palette + update theme-color meta. */
export function applyThemePreference(pref: ThemePreference): void {
  const r = resolvedTheme(pref);
  document.documentElement.setAttribute("data-theme", r);
  document.documentElement.setAttribute("data-theme-pref", pref);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", r === "dark" ? "#1a1a2e" : "#f4f4f8");
  }
}

export function setThemePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    /* ignore */
  }
  applyThemePreference(pref);
  window.dispatchEvent(new Event("promptly-theme-change"));
}

/** Call once on startup (before or after React root). */
export function initTheme(): void {
  applyThemePreference(getStoredTheme());
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (getStoredTheme() === "system") {
      applyThemePreference("system");
    }
  });
}
