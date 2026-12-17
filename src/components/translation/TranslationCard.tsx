import type { TranslationConnectionStatus } from "~/hooks/useTranslation";
import { useI18n } from "~/i18n/context";
import {
  type TranslationLanguage,
  type TranslationModel,
  type TranslationProvider,
  isTranslationLanguage,
} from "~/translation";
import "~/components/translation/TranslationCard.css";

interface TranslationCardProps {
  providers: readonly TranslationProvider[];
  provider: TranslationProvider;
  baseUrl: string;
  batchSize: number;
  sourceLanguage: TranslationLanguage | "";
  targetLanguage: TranslationLanguage;
  connectionStatus: TranslationConnectionStatus;
  availableModels: TranslationModel[];
  selectedModelKey: string;
  healthError: string;
  isReady: boolean;
  loading: boolean;
  selectedChapterCount: number;
  onProviderChange: (providerId: string) => void;
  onBaseUrlChange: (url: string) => void;
  onBatchSizeChange: (size: number) => void;
  onSourceLanguageChange: (language: TranslationLanguage | "") => void;
  onTargetLanguageChange: (language: TranslationLanguage) => void;
  onCheckHealth: () => void;
  onModelChange: (modelKey: string) => void;
  onBatchTranslate: () => void;
}

export function TranslationCard({
  providers,
  provider,
  baseUrl,
  batchSize,
  sourceLanguage,
  targetLanguage,
  connectionStatus,
  availableModels,
  selectedModelKey,
  healthError,
  isReady,
  loading,
  selectedChapterCount,
  onProviderChange,
  onBaseUrlChange,
  onBatchSizeChange,
  onSourceLanguageChange,
  onTargetLanguageChange,
  onCheckHealth,
  onModelChange,
  onBatchTranslate,
}: TranslationCardProps) {
  const { t } = useI18n();
  const checking = connectionStatus === "checking";

  const statusText = {
    idle: t.translation.statusIdle,
    checking: t.translation.statusChecking,
    online: t.translation.statusOnline,
    offline: t.translation.statusOffline,
  }[connectionStatus];

  return (
    <section className="card translation-card">
      <div className="section-title">
        <h2>{t.translation.sectionTitle}</h2>
        <span className={`translation-badge ${connectionStatus}`}>
          {statusText}
        </span>
      </div>

      <div className="translation-field">
        <label htmlFor="translation-provider">
          {t.translation.providerLabel}
        </label>
        <select
          id="translation-provider"
          value={provider.id}
          disabled={loading || checking}
          onChange={(event) => onProviderChange(event.currentTarget.value)}
        >
          {providers.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      {provider.requiresBaseUrl && (
        <div className="translation-field">
          <label htmlFor="translation-url">
            {t.translation.backendUrlLabel}
          </label>
          <div className="translation-row">
            <input
              id="translation-url"
              type="url"
              placeholder={
                provider.defaultBaseUrl || t.translation.backendUrlPlaceholder
              }
              value={baseUrl}
              disabled={loading || checking}
              onChange={(event) => onBaseUrlChange(event.currentTarget.value)}
            />
            <button
              className="secondary"
              type="button"
              onClick={onCheckHealth}
              disabled={loading || checking || !baseUrl.trim()}
            >
              {checking
                ? t.translation.checkingHealth
                : t.translation.checkHealthButton}
            </button>
          </div>
          {healthError && <p className="translation-error">{healthError}</p>}
        </div>
      )}

      <div className="translation-lang-grid">
        <div className="translation-field">
          <label htmlFor="translation-source-lang">
            {t.translation.sourceLanguageLabel}
          </label>
          <select
            id="translation-source-lang"
            value={sourceLanguage}
            disabled={loading || checking}
            onChange={(event) => {
              const value = event.currentTarget.value;
              onSourceLanguageChange(isTranslationLanguage(value) ? value : "");
            }}
          >
            <option value="">{t.translation.sourceLanguagePlaceholder}</option>
            <option value="zh">{t.translation.langZh}</option>
            <option value="en">{t.translation.langEn}</option>
            <option value="vi">{t.translation.langVi}</option>
          </select>
        </div>

        <div className="translation-field">
          <label htmlFor="translation-target-lang">
            {t.translation.targetLanguageLabel}
          </label>
          <select
            id="translation-target-lang"
            value={targetLanguage}
            disabled={loading || checking}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (isTranslationLanguage(value)) {
                onTargetLanguageChange(value);
              }
            }}
          >
            <option value="vi">{t.translation.langVi}</option>
            <option value="en">{t.translation.langEn}</option>
            <option value="zh">{t.translation.langZh}</option>
          </select>
        </div>
      </div>

      {connectionStatus === "online" && (
        <div className="translation-field">
          <label htmlFor="translation-model">{t.translation.modelLabel}</label>
          {!sourceLanguage ? (
            <p className="translation-empty">
              {t.translation.selectSourceLanguageFirst}
            </p>
          ) : availableModels.length === 0 ? (
            <p className="translation-empty">
              {t.translation.noModelsForLanguagePair}
            </p>
          ) : (
            <select
              id="translation-model"
              value={selectedModelKey}
              disabled={loading}
              onChange={(event) => onModelChange(event.currentTarget.value)}
            >
              {availableModels.map((model) => (
                <option key={model.key} value={model.key}>
                  {model.name}
                  {model.variant ? ` (${model.variant})` : ""}
                  {model.loaded ? ` · ${t.translation.modelLoadedTag}` : ""}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="translation-field">
        <label htmlFor="translation-batch-size">
          {t.translation.batchSizeLabel}
        </label>
        <input
          id="translation-batch-size"
          type="number"
          min={1}
          max={provider.maxBatchSize}
          step={1}
          value={batchSize}
          disabled={loading || checking}
          onChange={(event) => {
            const parsed = Number(event.currentTarget.value);
            if (Number.isFinite(parsed) && parsed >= 1) {
              onBatchSizeChange(parsed);
            }
          }}
        />
        <small className="translation-hint">
          {t.translation.batchSizeHint(provider.maxBatchSize)}
        </small>
      </div>

      {selectedChapterCount > 0 && (
        <div className="translation-actions">
          <button
            className="secondary translation-batch-btn"
            type="button"
            onClick={onBatchTranslate}
            disabled={loading || checking || !isReady}
            title={isReady ? undefined : t.translation.connectFirstHint}
          >
            {loading
              ? t.translation.batchTranslating
              : t.translation.batchTranslateButton(selectedChapterCount)}
          </button>
          {!isReady && (
            <small className="translation-hint">
              {!sourceLanguage
                ? t.translation.selectSourceLanguageFirst
                : t.translation.connectFirstHint}
            </small>
          )}
        </div>
      )}
    </section>
  );
}
