import { useI18n } from "~/i18n/context";
import "~/components/book/CoverEditor.css";

interface CoverEditorProps {
  coverUrl?: string;
  disabled: boolean;
  onChange: (coverUrl: string | undefined) => void;
  onError: (message: string) => void;
}

const COVER_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function CoverEditor({
  coverUrl,
  disabled,
  onChange,
  onError,
}: CoverEditorProps) {
  const { t } = useI18n();

  function upload(file: File | undefined) {
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) {
      onError(t.book.coverInvalidType);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange(reader.result);
        onError("");
      }
    };
    reader.onerror = () => onError(t.book.coverReadError);
    reader.readAsDataURL(file);
  }

  return (
    <div className="cover-editor">
      <div className="cover-preview">
        {coverUrl ? (
          <img src={coverUrl} alt={t.book.coverAlt} />
        ) : (
          <span>
            {t.book.noCoverLine1}
            <br />
            {t.book.noCoverLine2}
          </span>
        )}
      </div>
      <div className="cover-controls">
        <strong>{t.book.coverTitle}</strong>
        <p>{t.book.coverHint}</p>
        <label className="cover-upload">
          {t.book.coverUpload}
          <input
            type="file"
            accept={COVER_TYPES.join(",")}
            disabled={disabled}
            onChange={(event) => {
              upload(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {coverUrl && (
          <button
            type="button"
            className="cover-remove"
            disabled={disabled}
            onClick={() => onChange(undefined)}
          >
            {t.book.coverRemove}
          </button>
        )}
      </div>
    </div>
  );
}
