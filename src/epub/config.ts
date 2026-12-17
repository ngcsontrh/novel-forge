import { type AppLocale, isAppLocale } from "~/i18n";

export interface EpubOptions {
  language: AppLocale;
  includeCover: boolean;
  compressCover: boolean;
  coverMaxWidth: number;
  coverQuality: number;
  compressionLevel: number;
}

export const DEFAULT_EPUB_OPTIONS: EpubOptions = {
  language: "vi",
  includeCover: true,
  compressCover: true,
  coverMaxWidth: 600,
  coverQuality: 0.7,
  compressionLevel: 9,
};

export function normalizeEpubOptions(
  options?: Partial<EpubOptions>,
): EpubOptions {
  return {
    language: isAppLocale(options?.language)
      ? options.language
      : DEFAULT_EPUB_OPTIONS.language,
    includeCover: options?.includeCover ?? DEFAULT_EPUB_OPTIONS.includeCover,
    compressCover: options?.compressCover ?? DEFAULT_EPUB_OPTIONS.compressCover,
    coverMaxWidth: clampInt(
      options?.coverMaxWidth,
      200,
      2000,
      DEFAULT_EPUB_OPTIONS.coverMaxWidth,
    ),
    coverQuality: clampNumber(
      options?.coverQuality,
      0.3,
      0.95,
      DEFAULT_EPUB_OPTIONS.coverQuality,
    ),
    compressionLevel: clampInt(
      options?.compressionLevel,
      1,
      9,
      DEFAULT_EPUB_OPTIONS.compressionLevel,
    ),
  };
}

function clampInt(
  value: number | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function clampNumber(
  value: number | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}
