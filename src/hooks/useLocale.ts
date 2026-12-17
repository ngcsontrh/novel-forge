import { useEffect, useState } from "react";
import {
  type AppLocale,
  type LocalePreference,
  isLocalePreference,
  resolveLocale,
} from "~/i18n";

const LOCALE_STORAGE_KEY = "localePreference";

export function useLocale() {
  const [preference, setPreferenceState] = useState<LocalePreference>("auto");
  const [ready, setReady] = useState(false);

  const locale: AppLocale = resolveLocale(preference);

  useEffect(() => {
    let active = true;

    chrome.storage.local
      .get(LOCALE_STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        const saved = stored[LOCALE_STORAGE_KEY];
        if (isLocalePreference(saved)) {
          setPreferenceState(saved);
        }
        setReady(true);
      })
      .catch(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  function setPreference(next: LocalePreference) {
    setPreferenceState(next);
    void chrome.storage.local
      .set({ [LOCALE_STORAGE_KEY]: next })
      .catch(() => undefined);
  }

  return {
    preference,
    locale,
    ready,
    setPreference,
  };
}
