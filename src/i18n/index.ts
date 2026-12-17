import { en } from "~/i18n/locales/en";
import { vi } from "~/i18n/locales/vi";
import { zh } from "~/i18n/locales/zh";
import type { AppLocale, TranslationDictionary } from "~/i18n/types";

const DICTIONARIES: Record<AppLocale, TranslationDictionary> = {
  en,
  vi,
  zh,
};

export function getTranslations(locale: AppLocale): TranslationDictionary {
  return DICTIONARIES[locale];
}

export {
  detectBrowserLocale,
  isAppLocale,
  isLocalePreference,
  resolveLocale,
} from "~/i18n/detect";
export type {
  AppLocale,
  LocalePreference,
  TranslationDictionary,
} from "~/i18n/types";
