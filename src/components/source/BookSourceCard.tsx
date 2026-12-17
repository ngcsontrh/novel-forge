import { useState } from "react";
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
  const [epubFile, setEpubFile] = useState<File>();

  return (
    <section className="card source">
      <label htmlFor="source">URL trang truyện</label>
      <div className="source-row">
        <input
          id="source"
          type="url"
          placeholder="Dán URL truyện"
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
          {canResume ? "Tiếp tục sau xác minh" : "Đọc lại từ nguồn"}
        </button>
      </div>
      <div className="upload-row">
        <label htmlFor="epub-upload">
          Hoặc chọn EPUB để đọc danh sách chương
        </label>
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
            {usingImportedEpub ? "Đọc EPUB khác" : "Đọc EPUB"}
          </button>
        </div>
      </div>
    </section>
  );
}
