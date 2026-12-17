import { useEffect, useState } from "react";
import { normalizeBatchSize } from "~/services/chapterTranslator";
import {
  DEFAULT_TRANSLATION_PROVIDER_ID,
  type TranslationLanguage,
  type TranslationModel,
  type TranslationProvider,
  filterModelsForLanguagePair,
  findTranslationProvider,
  isTranslationLanguage,
  listTranslationProviders,
  requireTranslationProvider,
} from "~/translation";

const TRANSLATION_STORAGE_KEY = "translationSettings";

export type TranslationConnectionStatus =
  "idle" | "checking" | "online" | "offline";

interface StoredTranslationSettings {
  providerId: string;
  baseUrls: Record<string, string>;
  selectedModelKeys: Record<string, string>;
  batchSizes: Record<string, number>;
  sourceLanguage: TranslationLanguage | "";
  targetLanguage: TranslationLanguage;
}

const DEFAULT_STORED_SETTINGS: StoredTranslationSettings = {
  providerId: DEFAULT_TRANSLATION_PROVIDER_ID,
  baseUrls: {},
  selectedModelKeys: {},
  batchSizes: {},
  sourceLanguage: "",
  targetLanguage: "vi",
};

function parseStoredSettings(value: unknown): StoredTranslationSettings {
  if (!value || typeof value !== "object") return DEFAULT_STORED_SETTINGS;
  const raw = value as Record<string, unknown>;
  const providerId =
    typeof raw.providerId === "string" &&
    findTranslationProvider(raw.providerId)
      ? raw.providerId
      : DEFAULT_TRANSLATION_PROVIDER_ID;

  const baseUrls: Record<string, string> = {};
  if (raw.baseUrls && typeof raw.baseUrls === "object") {
    for (const [key, entry] of Object.entries(
      raw.baseUrls as Record<string, unknown>,
    )) {
      if (typeof entry === "string") baseUrls[key] = entry;
    }
  }

  const selectedModelKeys: Record<string, string> = {};
  if (raw.selectedModelKeys && typeof raw.selectedModelKeys === "object") {
    for (const [key, entry] of Object.entries(
      raw.selectedModelKeys as Record<string, unknown>,
    )) {
      if (typeof entry === "string") selectedModelKeys[key] = entry;
    }
  }

  const batchSizes: Record<string, number> = {};
  if (raw.batchSizes && typeof raw.batchSizes === "object") {
    for (const [key, entry] of Object.entries(
      raw.batchSizes as Record<string, unknown>,
    )) {
      if (typeof entry === "number" && Number.isFinite(entry)) {
        batchSizes[key] = entry;
      }
    }
  }

  const sourceLanguage = isTranslationLanguage(raw.sourceLanguage)
    ? raw.sourceLanguage
    : "";
  const targetLanguage = isTranslationLanguage(raw.targetLanguage)
    ? raw.targetLanguage
    : "vi";

  return {
    providerId,
    baseUrls,
    selectedModelKeys,
    batchSizes,
    sourceLanguage,
    targetLanguage,
  };
}

export function useTranslation() {
  const providers = listTranslationProviders();
  const [settings, setSettings] = useState<StoredTranslationSettings>(
    DEFAULT_STORED_SETTINGS,
  );
  const [connectionStatus, setConnectionStatus] =
    useState<TranslationConnectionStatus>("idle");
  const [models, setModels] = useState<TranslationModel[]>([]);
  const [defaultModelKey, setDefaultModelKey] = useState<string | undefined>();
  const [healthError, setHealthError] = useState("");

  const provider: TranslationProvider = requireTranslationProvider(
    settings.providerId,
  );
  const baseUrl = settings.baseUrls[provider.id] ?? provider.defaultBaseUrl;
  const batchSize = normalizeBatchSize(
    settings.batchSizes[provider.id],
    provider.maxBatchSize,
    provider.defaultBatchSize,
  );
  const { sourceLanguage, targetLanguage } = settings;
  const availableModels = filterModelsForLanguagePair(
    models,
    sourceLanguage,
    targetLanguage,
  );
  const selectedModelKey = settings.selectedModelKeys[provider.id] ?? "";
  const selectedModel = availableModels.find(
    (model) => model.key === selectedModelKey,
  );
  const isReady = Boolean(
    connectionStatus === "online" && sourceLanguage && selectedModel,
  );

  useEffect(() => {
    let active = true;
    chrome.storage.local
      .get(TRANSLATION_STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        setSettings(parseStoredSettings(stored[TRANSLATION_STORAGE_KEY]));
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  function persistSettings(next: StoredTranslationSettings) {
    setSettings(next);
    void chrome.storage.local
      .set({ [TRANSLATION_STORAGE_KEY]: next })
      .catch(() => undefined);
  }

  function pickPreferredModelKey(
    candidates: TranslationModel[],
    currentKey: string,
    preferredDefault?: string,
  ): string {
    if (candidates.some((model) => model.key === currentKey)) return currentKey;
    return (
      candidates.find((model) => model.key === preferredDefault)?.key ??
      candidates[0]?.key ??
      ""
    );
  }

  function setProviderId(nextProviderId: string) {
    if (!findTranslationProvider(nextProviderId)) return;
    setConnectionStatus("idle");
    setModels([]);
    setDefaultModelKey(undefined);
    setHealthError("");
    persistSettings({ ...settings, providerId: nextProviderId });
  }

  function setBaseUrl(nextBaseUrl: string) {
    setConnectionStatus("idle");
    setHealthError("");
    persistSettings({
      ...settings,
      baseUrls: { ...settings.baseUrls, [provider.id]: nextBaseUrl },
    });
  }

  function setSourceLanguage(nextSource: TranslationLanguage | "") {
    const nextCandidates = filterModelsForLanguagePair(
      models,
      nextSource,
      targetLanguage,
    );
    const nextModelKey = pickPreferredModelKey(
      nextCandidates,
      selectedModelKey,
      defaultModelKey,
    );
    persistSettings({
      ...settings,
      sourceLanguage: nextSource,
      selectedModelKeys: {
        ...settings.selectedModelKeys,
        [provider.id]: nextModelKey,
      },
    });
  }

  function setTargetLanguage(nextTarget: TranslationLanguage) {
    const nextCandidates = filterModelsForLanguagePair(
      models,
      sourceLanguage,
      nextTarget,
    );
    const nextModelKey = pickPreferredModelKey(
      nextCandidates,
      selectedModelKey,
      defaultModelKey,
    );
    persistSettings({
      ...settings,
      targetLanguage: nextTarget,
      selectedModelKeys: {
        ...settings.selectedModelKeys,
        [provider.id]: nextModelKey,
      },
    });
  }

  function setSelectedModelKey(modelKey: string) {
    persistSettings({
      ...settings,
      selectedModelKeys: {
        ...settings.selectedModelKeys,
        [provider.id]: modelKey,
      },
    });
  }

  function setBatchSize(nextBatchSize: number) {
    const normalized = normalizeBatchSize(
      nextBatchSize,
      provider.maxBatchSize,
      provider.defaultBatchSize,
    );
    persistSettings({
      ...settings,
      batchSizes: {
        ...settings.batchSizes,
        [provider.id]: normalized,
      },
    });
  }

  async function checkHealth(): Promise<boolean> {
    setConnectionStatus("checking");
    setHealthError("");
    try {
      const normalizedUrl = provider.normalizeBaseUrl(baseUrl);
      const result = await provider.checkHealth({ baseUrl: normalizedUrl });
      const liveModels = result.models;
      setModels(liveModels);
      setDefaultModelKey(result.defaultModelKey);

      if (!result.ok) {
        setConnectionStatus("offline");
        return false;
      }

      const matchingModels = filterModelsForLanguagePair(
        liveModels,
        sourceLanguage,
        targetLanguage,
      );
      const preferredModelKey = pickPreferredModelKey(
        matchingModels,
        selectedModelKey,
        result.defaultModelKey,
      );

      persistSettings({
        ...settings,
        baseUrls: { ...settings.baseUrls, [provider.id]: normalizedUrl },
        selectedModelKeys: {
          ...settings.selectedModelKeys,
          [provider.id]: preferredModelKey,
        },
      });
      setConnectionStatus("online");
      return true;
    } catch (reason) {
      setModels([]);
      setDefaultModelKey(undefined);
      setConnectionStatus("offline");
      setHealthError(
        reason instanceof Error ? reason.message : "Connection failed.",
      );
      return false;
    }
  }

  return {
    providers,
    provider,
    baseUrl,
    batchSize,
    sourceLanguage,
    targetLanguage,
    connectionStatus,
    models,
    availableModels,
    selectedModelKey,
    selectedModel,
    healthError,
    isReady,
    setProviderId,
    setBaseUrl,
    setBatchSize,
    setSourceLanguage,
    setTargetLanguage,
    setSelectedModelKey,
    checkHealth,
  };
}
