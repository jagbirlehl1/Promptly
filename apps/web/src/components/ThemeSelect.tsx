import { useSyncExternalStore } from "react";
import { getStoredTheme, setThemePreference, type ThemePreference } from "../theme";

function subscribe(cb: () => void) {
  const onStorage = () => cb();
  const onTheme = () => cb();
  window.addEventListener("storage", onStorage);
  window.addEventListener("promptly-theme-change", onTheme);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("promptly-theme-change", onTheme);
  };
}

function getSnapshot(): ThemePreference {
  return getStoredTheme();
}

function getServerSnapshot(): ThemePreference {
  return "light";
}

export function ThemeSelect() {
  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <label className="theme-select" htmlFor="promptly-theme">
      <span className="visually-hidden">Theme</span>
      <select
        id="promptly-theme"
        className="theme-select-input"
        value={value}
        onChange={(e) => setThemePreference(e.target.value as ThemePreference)}
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
    </label>
  );
}
