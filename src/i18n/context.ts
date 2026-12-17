import { createContext, useContext } from "react";
import type {
  AppLocale,
  LocalePreference,
  TranslationDictionary,
} from "~/i18n/types";

export interface I18nContextValue {
  locale: AppLocale;
  preference: LocalePreference;
  ready: boolean;
  setPreference: (next: LocalePreference) => void;
  t: TranslationDictionary;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return value;
}
