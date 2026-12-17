import { useEffect, useState } from "react";
import {
  DEFAULT_EPUB_OPTIONS,
  type EpubOptions,
  normalizeEpubOptions,
} from "~/epub";

const EPUB_OPTIONS_STORAGE_KEY = "epubOptions";

export function useEpubOptions() {
  const [options, setOptions] = useState<EpubOptions>(DEFAULT_EPUB_OPTIONS);

  useEffect(() => {
    let active = true;
    chrome.storage.local
      .get(EPUB_OPTIONS_STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        const saved = stored[EPUB_OPTIONS_STORAGE_KEY];
        if (saved && typeof saved === "object") {
          setOptions(normalizeEpubOptions(saved as Partial<EpubOptions>));
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  function updateOption<K extends keyof EpubOptions>(
    key: K,
    value: EpubOptions[K],
  ) {
    setOptions((current) => {
      const next = normalizeEpubOptions({ ...current, [key]: value });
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
