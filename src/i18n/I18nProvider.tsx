import type { ReactNode } from "react";
import { type AppLocale, type LocalePreference, getTranslations } from "~/i18n";
import { I18nContext } from "~/i18n/context";

interface I18nProviderProps {
  locale: AppLocale;
  preference: LocalePreference;
  ready: boolean;
  setPreference: (next: LocalePreference) => void;
  children: ReactNode;
}

export function I18nProvider({
  locale,
  preference,
  ready,
  setPreference,
  children,
}: I18nProviderProps) {
  const t = getTranslations(locale);
  return (
    <I18nContext.Provider
      value={{ locale, preference, ready, setPreference, t }}
    >
      {children}
    </I18nContext.Provider>
  );
}
