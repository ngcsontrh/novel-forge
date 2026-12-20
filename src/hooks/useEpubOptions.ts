import { useEffect, useState } from "react";
import {
  DEFAULT_EPUB_OPTIONS,
  type EpubOptions,
  normalizeEpubOptions,
} from "~/epub";
import { type LocalePreference, isLocalePreference } from "~/i18n";

export interface EpubSettings extends Omit<EpubOptions, "language"> {
  language: LocalePreference;
}

const DEFAULT_EPUB_SETTINGS: EpubSettings = {
  ...DEFAULT_EPUB_OPTIONS,
  language: "auto",
};

const EPUB_OPTIONS_STORAGE_KEY = "epubOptions";

function normalizeEpubSettings(saved?: Partial<EpubSettings>): EpubSettings {
  const normalized = normalizeEpubOptions(
    saved
      ? {
          includeCover: saved.includeCover,
          compressCover: saved.compressCover,
          coverMaxWidth: saved.coverMaxWidth,
          coverQuality: saved.coverQuality,
          compressionLevel: saved.compressionLevel,
          splitMode: saved.splitMode,
          chaptersPerPart: saved.chaptersPerPart,
          partCount: saved.partCount,
        }
      : undefined,
  );
  return {
    includeCover: normalized.includeCover,
    compressCover: normalized.compressCover,
    coverMaxWidth: normalized.coverMaxWidth,
    coverQuality: normalized.coverQuality,
    compressionLevel: normalized.compressionLevel,
    splitMode: normalized.splitMode,
    chaptersPerPart: normalized.chaptersPerPart,
    partCount: normalized.partCount,
    language: isLocalePreference(saved?.language) ? saved.language : "auto",
  };
}

export function useEpubOptions() {
  const [options, setOptions] = useState<EpubSettings>(DEFAULT_EPUB_SETTINGS);

  useEffect(() => {
    let active = true;
    chrome.storage.local
      .get(EPUB_OPTIONS_STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        const saved = stored[EPUB_OPTIONS_STORAGE_KEY];
        if (saved && typeof saved === "object") {
          setOptions(normalizeEpubSettings(saved as Partial<EpubSettings>));
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  function updateOption<K extends keyof EpubSettings>(
    key: K,
    value: EpubSettings[K],
  ) {
    setOptions((current) => {
      const next = normalizeEpubSettings({ ...current, [key]: value });
      void chrome.storage.local
        .set({ [EPUB_OPTIONS_STORAGE_KEY]: next })
        .catch(() => undefined);
      return next;
    });
  }

  return {
    options,
    updateOption,
  };
}
