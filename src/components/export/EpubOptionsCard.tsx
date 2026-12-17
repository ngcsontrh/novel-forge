import type { EpubSettings } from "~/hooks/useEpubOptions";
import { isLocalePreference } from "~/i18n";
import { useI18n } from "~/i18n/context";
import "~/components/export/EpubOptionsCard.css";

interface EpubOptionsCardProps {
  options: EpubSettings;
  disabled: boolean;
  onChange: <K extends keyof EpubSettings>(
    key: K,
    value: EpubSettings[K],
  ) => void;
}

export function EpubOptionsCard({
  options,
  disabled,
  onChange,
}: EpubOptionsCardProps) {
  const { t } = useI18n();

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
    </section>
  );
}
