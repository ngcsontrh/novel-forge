import type { AppLocale, LocalePreference } from "~/i18n/types";

export function isAppLocale(value: unknown): value is AppLocale {
  return value === "en" || value === "vi" || value === "zh";
}

export function isLocalePreference(value: unknown): value is LocalePreference {
  return value === "auto" || isAppLocale(value);
}

export function detectBrowserLocale(languages?: readonly string[]): AppLocale {
  const candidates =
    languages ??
    (typeof navigator !== "undefined"
      ? navigator.languages?.length
        ? navigator.languages
        : [navigator.language]
      : []);

  for (const raw of candidates) {
    const normalized = raw.trim().toLowerCase();
    if (normalized.startsWith("vi")) return "vi";
    if (normalized.startsWith("zh")) return "zh";
    if (normalized.startsWith("en")) return "en";
  }

  return "en";
}

export function resolveLocale(
  preference: LocalePreference,
  browserLanguages?: readonly string[],
): AppLocale {
  if (preference !== "auto") return preference;
  return detectBrowserLocale(browserLanguages);
}
