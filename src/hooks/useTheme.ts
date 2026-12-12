import { useEffect, useState } from "react";

export type ThemePreference = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "themePreference";

function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    chrome.storage.local
      .get(THEME_STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        if (isThemePreference(stored[THEME_STORAGE_KEY]))
          setPreferenceState(stored[THEME_STORAGE_KEY]);
        setReady(true);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(
          reason instanceof Error
            ? `Không thể tải cài đặt giao diện: ${reason.message}`
            : "Không thể tải cài đặt giao diện đã lưu.",
        );
        setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      document.documentElement.dataset.theme =
        preference === "system"
          ? colorScheme.matches
            ? "dark"
            : "light"
          : preference;
    };

    applyTheme();
    if (preference !== "system") return;
    colorScheme.addEventListener("change", applyTheme);
    return () => colorScheme.removeEventListener("change", applyTheme);
  }, [preference]);

  async function setPreference(nextPreference: ThemePreference) {
    const previousPreference = preference;
    setPreferenceState(nextPreference);
    setError("");

    try {
      await chrome.storage.local.set({
        [THEME_STORAGE_KEY]: nextPreference,
      });
    } catch (reason: unknown) {
      setPreferenceState(previousPreference);
      setError(
        reason instanceof Error
          ? `Không thể lưu cài đặt giao diện: ${reason.message}`
          : "Không thể lưu cài đặt giao diện.",
      );
    }
  }

  return { preference, setPreference, ready, error };
}
