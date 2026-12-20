import { estimateEpubPartCount, isEpubSplitMode } from "~/epub";
import type { EpubSettings } from "~/hooks/useEpubOptions";
import { isLocalePreference } from "~/i18n";
import { useI18n } from "~/i18n/context";
import "~/components/export/EpubOptionsCard.css";

interface EpubOptionsCardProps {
  options: EpubSettings;
  disabled: boolean;
  selectedChapterCount?: number;
  onChange: <K extends keyof EpubSettings>(
    key: K,
    value: EpubSettings[K],
  ) => void;
}

export function EpubOptionsCard({
  options,
  disabled,
  selectedChapterCount = 0,
  onChange,
}: EpubOptionsCardProps) {
  const { t } = useI18n();
  const estimatedParts =
    options.splitMode !== "none" && selectedChapterCount > 0
      ? estimateEpubPartCount(selectedChapterCount, options)
      : 0;

  return (
    <section className="card epub-options">
      <div className="section-title">
        <h2>{t.epubOptions.sectionTitle}</h2>
      </div>

      <div className="epub-field">
        <label htmlFor="epub-language">{t.epubOptions.bookLanguageLabel}</label>
        <select
          id="epub-language"
          value={options.language}
          disabled={disabled}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (isLocalePreference(value)) {
              onChange("language", value);
            }
          }}
        >
          <option value="auto">{t.epubOptions.bookLanguageAuto}</option>
          <option value="vi">Tiếng Việt (vi)</option>
          <option value="en">English (en)</option>
          <option value="zh">简体中文 (zh)</option>
        </select>
        <small className="epub-field-hint">
          {t.epubOptions.bookLanguageHint}
        </small>
      </div>

      <label className="epub-toggle">
        <input
          type="checkbox"
          checked={options.includeCover}
          disabled={disabled}
          onChange={(event) => onChange("includeCover", event.target.checked)}
        />
        <div>
          <strong>{t.epubOptions.includeCoverTitle}</strong>
          <small>{t.epubOptions.includeCoverHint}</small>
        </div>
      </label>

      {options.includeCover && (
        <>
          <label className="epub-toggle">
            <input
              type="checkbox"
              checked={options.compressCover}
              disabled={disabled}
              onChange={(event) =>
                onChange("compressCover", event.target.checked)
              }
            />
            <div>
              <strong>{t.epubOptions.compressCoverTitle}</strong>
              <small>{t.epubOptions.compressCoverHint}</small>
            </div>
          </label>

          {options.compressCover && (
            <div className="epub-grid">
              <div>
                <label htmlFor="cover-max-width">
                  {t.epubOptions.maxWidthLabel}
                </label>
                <select
                  id="cover-max-width"
                  value={options.coverMaxWidth}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange("coverMaxWidth", Number(event.target.value))
                  }
                >
                  <option value={400}>{t.epubOptions.maxWidth400}</option>
                  <option value={600}>{t.epubOptions.maxWidth600}</option>
                  <option value={800}>{t.epubOptions.maxWidth800}</option>
                  <option value={1000}>{t.epubOptions.maxWidth1000}</option>
                </select>
              </div>
              <div>
                <label htmlFor="cover-quality">
                  {t.epubOptions.qualityLabel}
                </label>
                <select
                  id="cover-quality"
                  value={options.coverQuality}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange("coverQuality", Number(event.target.value))
                  }
                >
                  <option value={0.55}>{t.epubOptions.quality55}</option>
                  <option value={0.7}>{t.epubOptions.quality70}</option>
                  <option value={0.85}>{t.epubOptions.quality85}</option>
                </select>
              </div>
            </div>
          )}
        </>
      )}

      <div className="epub-compression">
        <label htmlFor="epub-compression-level">
          {t.epubOptions.compressionLabel}
        </label>
        <select
          id="epub-compression-level"
          value={options.compressionLevel}
          disabled={disabled}
          onChange={(event) =>
            onChange("compressionLevel", Number(event.target.value))
          }
        >
          <option value={9}>{t.epubOptions.compression9}</option>
          <option value={6}>{t.epubOptions.compression6}</option>
          <option value={1}>{t.epubOptions.compression1}</option>
        </select>
      </div>

      <div className="epub-split">
        <label htmlFor="epub-split-mode">{t.epubOptions.splitModeLabel}</label>
        <select
          id="epub-split-mode"
          value={options.splitMode}
          disabled={disabled}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (isEpubSplitMode(value)) {
              onChange("splitMode", value);
            }
          }}
        >
          <option value="none">{t.epubOptions.splitModeNone}</option>
          <option value="chapters">{t.epubOptions.splitModeChapters}</option>
          <option value="parts">{t.epubOptions.splitModeParts}</option>
        </select>

        {options.splitMode === "chapters" && (
          <div className="epub-split-value">
            <label htmlFor="epub-chapters-per-part">
              {t.epubOptions.chaptersPerPartLabel}
            </label>
            <input
              id="epub-chapters-per-part"
              type="number"
              min={1}
              max={50000}
              step={50}
              value={options.chaptersPerPart}
              disabled={disabled}
              onChange={(event) => {
                const parsed = Number(event.currentTarget.value);
                if (Number.isFinite(parsed) && parsed >= 1) {
                  onChange("chaptersPerPart", parsed);
                }
              }}
            />
          </div>
        )}

        {options.splitMode === "parts" && (
          <div className="epub-split-value">
            <label htmlFor="epub-part-count">
              {t.epubOptions.partCountLabel}
            </label>
            <input
              id="epub-part-count"
              type="number"
              min={2}
              max={100}
              step={1}
              value={options.partCount}
              disabled={disabled}
              onChange={(event) => {
                const parsed = Number(event.currentTarget.value);
                if (Number.isFinite(parsed) && parsed >= 2) {
                  onChange("partCount", parsed);
                }
              }}
            />
          </div>
        )}

        <small className="epub-field-hint">{t.epubOptions.splitModeHint}</small>
        {estimatedParts > 1 && (
          <small className="epub-split-preview">
            {t.epubOptions.splitPreview(
              estimatedParts,
              Math.ceil(selectedChapterCount / estimatedParts),
            )}
          </small>
        )}
        {estimatedParts === 1 && (
          <small className="epub-split-preview">
            {t.epubOptions.splitSingleFileHint(selectedChapterCount)}
          </small>
        )}
      </div>
    </section>
  );
}
