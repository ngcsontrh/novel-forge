export type TranslationLanguage = "zh" | "vi" | "en";

export interface TranslationLanguagePair {
  source: TranslationLanguage;
  target: TranslationLanguage;
}

export interface TranslationProviderConfig {
  baseUrl: string;
  apiKey?: string;
}

export interface TranslationModel {
  key: string;
  id: string;
  variant?: string;
  name: string;
  available: boolean;
  loaded?: boolean;
  supportedPairs: readonly TranslationLanguagePair[];
}

export interface TranslationHealth {
  ok: boolean;
  defaultModelKey?: string;
  models: TranslationModel[];
}

export interface ChapterTranslationInput {
  id: string;
  title: string;
  text: string;
}

export interface ChapterTranslationOutput {
  id: string;
  title?: string;
  text: string;
}

export interface TranslateChaptersRequest {
  config: TranslationProviderConfig;
  model: TranslationModel;
  sourceLanguage: TranslationLanguage;
  targetLanguage: TranslationLanguage;
  chapters: ChapterTranslationInput[];
  signal?: AbortSignal;
}

export interface TranslationProvider {
  readonly id: string;
  readonly name: string;
  readonly requiresBaseUrl: boolean;
  readonly defaultBaseUrl: string;
  readonly defaultBatchSize: number;
  readonly maxBatchSize: number;
  normalizeBaseUrl(rawUrl: string): string;
  checkHealth(
    config: TranslationProviderConfig,
    signal?: AbortSignal,
  ): Promise<TranslationHealth>;
  translateChapters(
    request: TranslateChaptersRequest,
  ): Promise<ChapterTranslationOutput[]>;
}

export function isTranslationLanguage(
  value: unknown,
): value is TranslationLanguage {
  return value === "zh" || value === "vi" || value === "en";
}

export function supportsLanguagePair(
  model: TranslationModel,
  source: TranslationLanguage,
  target: TranslationLanguage,
): boolean {
  return model.supportedPairs.some(
    (pair) => pair.source === source && pair.target === target,
  );
}

export function filterModelsForLanguagePair(
  models: readonly TranslationModel[],
  source: TranslationLanguage | "",
  target: TranslationLanguage,
): TranslationModel[] {
  if (!source) return [];
  return models.filter(
    (model) => model.available && supportsLanguagePair(model, source, target),
  );
}
