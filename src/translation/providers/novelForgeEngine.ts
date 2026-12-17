import {
  type ChapterTranslationInput,
  type ChapterTranslationOutput,
  type TranslateChaptersRequest,
  type TranslationHealth,
  type TranslationLanguagePair,
  type TranslationModel,
  type TranslationProvider,
  type TranslationProviderConfig,
  isTranslationLanguage,
  supportsLanguagePair,
} from "~/translation/types";

interface EngineLanguagePairDto {
  source: string;
  target: string;
}

interface EngineModelInfoDto {
  id: string;
  dtype: string;
  name: string;
  available: boolean;
  loaded: boolean;
  supportedPairs?: EngineLanguagePairDto[];
}

interface EngineHealthResponse {
  ok: boolean;
  defaultModel: string;
  defaultDtype: string;
  inferenceLoadedModels: string[];
  models: EngineModelInfoDto[];
}

interface EngineSingleTranslateResponse {
  model: string;
  title?: string | null;
  translation: string;
  elapsedMs: number | string;
}

interface EngineBatchTranslateResponse {
  model: string;
  chapters: Array<{
    id: string;
    title: string | null;
    translation: string;
  }>;
  elapsedMs: number | string;
}

interface EngineApiError {
  detail?: string;
}

const DEFAULT_ENGINE_BASE_URL = "";
const DEFAULT_BATCH_SIZE = 5;
const MAX_BATCH_SIZE = 200;
const ENGINE_SUPPORTED_PAIRS = [{ source: "zh", target: "vi" }] as const;

export function buildEngineModelKey(id: string, dtype: string): string {
  return `${id}::${dtype}`;
}

export function normalizeEngineBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("Backend URL is required.");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid backend URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Backend URL must start with http:// or https://.");
  }

  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
}

function parseSupportedPairs(
  raw?: EngineLanguagePairDto[],
): readonly TranslationLanguagePair[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return ENGINE_SUPPORTED_PAIRS;
  }

  const parsed: TranslationLanguagePair[] = [];
  for (const item of raw) {
    const source = item?.source?.trim().toLowerCase();
    const target = item?.target?.trim().toLowerCase();
    if (isTranslationLanguage(source) && isTranslationLanguage(target)) {
      parsed.push({ source, target });
    }
  }
  return parsed.length > 0 ? parsed : ENGINE_SUPPORTED_PAIRS;
}

function mapEngineModel(dto: EngineModelInfoDto): TranslationModel {
  return {
    key: buildEngineModelKey(dto.id, dto.dtype),
    id: dto.id,
    variant: dto.dtype,
    name: dto.name,
    available: Boolean(dto.available),
    loaded: Boolean(dto.loaded),
    supportedPairs: parseSupportedPairs(dto.supportedPairs),
  };
}

async function readErrorDetail(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data = (await response.json()) as EngineApiError;
    if (typeof data.detail === "string" && data.detail.trim()) {
      return data.detail.trim();
    }
  } catch {
    // Fall back to HTTP status message.
  }
  return `${fallback} (HTTP ${response.status})`;
}

export function chunkChapters<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

export const novelForgeEngineProvider: TranslationProvider = {
  id: "novel-forge-engine",
  name: "Novel Forge Engine",
  requiresBaseUrl: true,
  defaultBaseUrl: DEFAULT_ENGINE_BASE_URL,
  defaultBatchSize: DEFAULT_BATCH_SIZE,
  maxBatchSize: MAX_BATCH_SIZE,

  normalizeBaseUrl: normalizeEngineBaseUrl,

  async checkHealth(
    config: TranslationProviderConfig,
    signal?: AbortSignal,
  ): Promise<TranslationHealth> {
    const baseUrl = normalizeEngineBaseUrl(config.baseUrl);
    const response = await fetch(`${baseUrl}/api/health`, {
      method: "GET",
      signal,
    });
    if (!response.ok) {
      throw new Error(await readErrorDetail(response, "Health check failed"));
    }

    const payload = (await response.json()) as EngineHealthResponse;
    const models = Array.isArray(payload.models)
      ? payload.models.map(mapEngineModel)
      : [];
    const defaultModelKey =
      payload.defaultModel && payload.defaultDtype
        ? buildEngineModelKey(payload.defaultModel, payload.defaultDtype)
        : undefined;

    return {
      ok: Boolean(payload.ok),
      defaultModelKey,
      models,
    };
  },

  async translateChapters(
    request: TranslateChaptersRequest,
  ): Promise<ChapterTranslationOutput[]> {
    if (!request.chapters.length) return [];
    if (
      !supportsLanguagePair(
        request.model,
        request.sourceLanguage,
        request.targetLanguage,
      )
    ) {
      throw new Error(
        `Model ${request.model.name} does not support ${request.sourceLanguage} -> ${request.targetLanguage}.`,
      );
    }

    const baseUrl = normalizeEngineBaseUrl(request.config.baseUrl);

    if (request.chapters.length === 1) {
      const single = request.chapters[0];
      const response = await fetch(`${baseUrl}/api/translate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: single.text,
          title: single.title || null,
          model: request.model.id,
          dtype: request.model.variant ?? null,
        }),
        signal: request.signal,
      });

      if (!response.ok) {
        throw new Error(
          await readErrorDetail(response, "Translation request failed"),
        );
      }

      const payload = (await response.json()) as EngineSingleTranslateResponse;
      if (typeof payload.translation !== "string") {
        throw new Error("Invalid translation response from backend.");
      }

      return [
        {
          id: single.id,
          title: payload.title ?? undefined,
          text: payload.translation,
        },
      ];
    }

    const results: ChapterTranslationOutput[] = [];

    for (const batch of chunkChapters(request.chapters, MAX_BATCH_SIZE)) {
      const response = await fetch(`${baseUrl}/api/translate/batch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chapters: batch.map((chapter: ChapterTranslationInput) => ({
            id: chapter.id,
            title: chapter.title || null,
            text: chapter.text,
          })),
          model: request.model.id,
          dtype: request.model.variant ?? null,
        }),
        signal: request.signal,
      });

      if (!response.ok) {
        throw new Error(
          await readErrorDetail(response, "Translation request failed"),
        );
      }

      const payload = (await response.json()) as EngineBatchTranslateResponse;
      if (!Array.isArray(payload.chapters)) {
        throw new Error("Invalid translation response from backend.");
      }

      for (const item of payload.chapters) {
        results.push({
          id: item.id,
          title: item.title ?? undefined,
          text: item.translation,
        });
      }
    }

    return results;
  },
};
