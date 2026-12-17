import { useState } from "react";
import { useI18n } from "~/i18n/context";
import "~/components/source/BookSourceCard.css";

interface BookSourceCardProps {
  sourceUrl: string;
  loading: boolean;
  canResume: boolean;
  usingImportedEpub: boolean;
  onSourceUrlChange: (url: string) => void;
  onInspect: () => void;
  onResumeVerification: () => void;
  onReadEpub: (file: File) => void;
}

export function BookSourceCard({
  sourceUrl,
  loading,
  canResume,
  usingImportedEpub,
  onSourceUrlChange,
  onInspect,
  onResumeVerification,
  onReadEpub,
}: BookSourceCardProps) {
  const { t } = useI18n();
  const [epubFile, setEpubFile] = useState<File>();

  return (
    <section className="card source">
      <label htmlFor="source">{t.source.urlLabel}</label>
      <div className="source-row">
        <input
          id="source"
          type="url"
          placeholder={t.source.urlPlaceholder}
          value={sourceUrl}
          onChange={(event) => onSourceUrlChange(event.target.value)}
          disabled={loading || canResume}
        />
        <button
          className="secondary"
          type="button"
          onClick={canResume ? onResumeVerification : onInspect}
          disabled={loading || !sourceUrl.trim()}
        >
          {canResume ? t.source.resumeVerification : t.source.reloadFromSource}
        </button>
      </div>
      <div className="upload-row">
        <label htmlFor="epub-upload">{t.source.epubUploadLabel}</label>
        <div className="source-row">
          <input
            id="epub-upload"
            type="file"
            accept=".epub,application/epub+zip"
            onChange={(event) => setEpubFile(event.target.files?.[0])}
            disabled={loading}
          />
          <button
            className="secondary"
            type="button"
            onClick={() => epubFile && onReadEpub(epubFile)}
            disabled={loading || !epubFile}
          >
            {usingImportedEpub ? t.source.readAnotherEpub : t.source.readEpub}
          </button>
        </div>
      </div>
    </section>
  );
}
