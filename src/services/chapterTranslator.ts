import {
  chapterContentToText,
  chapterEditorTextToContent,
} from "~/content/chapterEditor";
import type {
  TranslationLanguage,
  TranslationModel,
  TranslationProvider,
  TranslationProviderConfig,
} from "~/translation";
import type { Chapter } from "~/types";

export interface TranslateChapterBatchOptions {
  provider: TranslationProvider;
  config: TranslationProviderConfig;
  model: TranslationModel;
  sourceLanguage: TranslationLanguage;
  targetLanguage: TranslationLanguage;
  chapters: Chapter[];
  batchSize?: number;
  onProgress?: (startIndex: number, endIndex: number, total: number) => void;
  onBatchComplete?: (translatedBatch: Chapter[]) => void | Promise<void>;
  signal?: AbortSignal;
}

export function normalizeBatchSize(
  value: number | undefined,
  maxBatchSize: number,
  fallback: number,
): number {
  const safeMax = Math.max(1, Math.round(maxBatchSize));
  const safeFallback = Math.min(safeMax, Math.max(1, Math.round(fallback)));
  if (typeof value !== "number" || !Number.isFinite(value)) return safeFallback;
  return Math.min(safeMax, Math.max(1, Math.round(value)));
}

export function formatTranslatorLabel(
  provider: TranslationProvider,
  model: TranslationModel,
): string {
  return model.variant
    ? `${provider.name} · ${model.name} (${model.variant})`
    : `${provider.name} · ${model.name}`;
}

export function applyChapterTranslation(
  chapter: Chapter,
  translatedTitle: string | undefined,
  translatedText: string,
  translatedBy: string,
): Chapter {
  const originalTitle = chapter.originalTitle ?? chapter.title;
  const originalContent = chapter.originalContent ?? chapter.content;
  const nextTitle = translatedTitle?.trim() || chapter.title;

  return {
    ...chapter,
    title: nextTitle,
    content: chapterEditorTextToContent(translatedText),
    originalTitle,
    originalContent,
    translatedBy,
  };
}

export async function translateChapterBatch({
  provider,
  config,
  model,
  sourceLanguage,
  targetLanguage,
  chapters,
  batchSize,
  onProgress,
  onBatchComplete,
  signal,
}: TranslateChapterBatchOptions): Promise<Chapter[]> {
  if (!chapters.length) return [];

  const effectiveBatchSize = normalizeBatchSize(
    batchSize,
    provider.maxBatchSize,
    provider.defaultBatchSize,
  );
  const label = formatTranslatorLabel(provider, model);
  const allTranslated: Chapter[] = [];

  for (let start = 0; start < chapters.length; start += effectiveBatchSize) {
    const slice = chapters.slice(start, start + effectiveBatchSize);
    const end = start + slice.length;
    onProgress?.(start + 1, end, chapters.length);

    const inputs = slice.map((chapter) => ({
      id: chapter.url,
      title: chapter.originalTitle ?? chapter.title,
      text: chapterContentToText(chapter.originalContent ?? chapter.content),
    }));

    const outputs = await provider.translateChapters({
      config,
      model,
      sourceLanguage,
      targetLanguage,
      chapters: inputs,
      signal,
    });

    const outputById = new Map(outputs.map((item) => [item.id, item]));
    const batchResult = slice.map((chapter) => {
      const translated = outputById.get(chapter.url);
      if (!translated) return chapter;
      return applyChapterTranslation(
        chapter,
        translated.title,
        translated.text,
        label,
      );
    });

    allTranslated.push(...batchResult);
    await onBatchComplete?.(batchResult);
  }

  return allTranslated;
}
