import type { BookMetadata } from "~/types";
import { CoverEditor } from "~/components/book/CoverEditor";
import { useI18n } from "~/i18n/context";
import "~/components/book/BookMetadataForm.css";

interface BookMetadataFormProps {
  chapterCount: number;
  metadata: BookMetadata;
  disabled: boolean;
  onChange: <K extends keyof BookMetadata>(
    key: K,
    value: BookMetadata[K],
  ) => void;
  onError: (message: string) => void;
  usingImportedEpub: boolean;
}

export function BookMetadataForm({
  chapterCount,
  metadata,
  disabled,
  onChange,
  onError,
  usingImportedEpub,
}: BookMetadataFormProps) {
  const { t } = useI18n();

  return (
    <section className="card fields">
      <div className="section-title">
        <h2>{t.book.sectionTitle}</h2>
        {chapterCount > 0 && <span>{t.book.chapterCount(chapterCount)}</span>}
      </div>
      <CoverEditor
        coverUrl={metadata.coverUrl}
        disabled={disabled}
        onChange={(coverUrl) => onChange("coverUrl", coverUrl)}
        onError={onError}
      />
      <label htmlFor="title">{t.book.titleLabel}</label>
      <input
        id="title"
        value={metadata.title}
        disabled={disabled}
        onChange={(event) => onChange("title", event.target.value)}
      />
      <label htmlFor="author">{t.book.authorLabel}</label>
      <input
        id="author"
        value={metadata.author}
        disabled={disabled}
        onChange={(event) => onChange("author", event.target.value)}
      />
      <label htmlFor="description">{t.book.descriptionLabel}</label>
      <textarea
        id="description"
        rows={4}
        value={metadata.description}
        disabled={disabled}
        onChange={(event) => onChange("description", event.target.value)}
      />
      <label htmlFor="tags">
        {t.book.tagsLabel} <small>{t.book.tagsHint}</small>
      </label>
      <input
        id="tags"
        value={metadata.tags}
        disabled={disabled}
        onChange={(event) => onChange("tags", event.target.value)}
      />
      {!usingImportedEpub && (
        <>
          <label htmlFor="delay">
            {t.book.delayLabel} <small>{t.book.delayUnitHint}</small>
          </label>
          <div className="unit-input">
            <input
              id="delay"
              type="number"
              min="0"
              step="100"
              value={metadata.delayMs}
              disabled={disabled}
              onChange={(event) =>
                onChange(
                  "delayMs",
                  Math.max(0, Number(event.target.value) || 0),
                )
              }
            />
            <span>ms</span>
          </div>
          <label htmlFor="random-delay">
            {t.book.randomDelayLabel} <small>{t.book.delayUnitHint}</small>
          </label>
          <div className="unit-input">
            <input
              id="random-delay"
              type="number"
              min="0"
              step="100"
              value={metadata.randomDelayMs}
              disabled={disabled}
              onChange={(event) => {
                const value = Number(event.target.value);
                onChange(
                  "randomDelayMs",
                  Math.max(0, Number.isFinite(value) ? value : 0),
                );
              }}
            />
            <span>ms</span>
          </div>
        </>
      )}
    </section>
  );
}
