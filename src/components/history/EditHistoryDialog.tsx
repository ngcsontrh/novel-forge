import { useI18n } from "~/i18n/context";
import type { EditHistoryEntry } from "~/types";
import "~/components/history/EditHistoryDialog.css";

interface EditHistoryDialogProps {
  entries: EditHistoryEntry[];
  loading: boolean;
  canOverwrite: boolean;
  onClose: () => void;
  onRestore: (entry: EditHistoryEntry) => void;
  onOverwrite: (id: string) => void;
  onDelete: (id: string) => void;
}

export function EditHistoryDialog({
  entries,
  loading,
  canOverwrite,
  onClose,
  onRestore,
  onOverwrite,
  onDelete,
}: EditHistoryDialogProps) {
  const { t } = useI18n();

  function confirmOverwrite(entry: EditHistoryEntry) {
    const title = entry.metadata.title || t.history.untitled;
    if (window.confirm(t.history.confirmOverwrite(title))) {
      onOverwrite(entry.id);
    }
  }

  function confirmDelete(entry: EditHistoryEntry) {
    const title = entry.metadata.title || t.history.untitled;
    if (window.confirm(t.history.confirmDelete(title))) {
      onDelete(entry.id);
    }
  }

  return (
    <div
      className="history-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="history-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-title"
      >
        <div className="history-heading">
          <h2 id="history-title">{t.history.title}</h2>
          <button className="secondary" type="button" onClick={onClose}>
            {t.history.closeButton}
          </button>
        </div>
        {entries.length === 0 ? (
          <p className="empty-history">{t.history.empty}</p>
        ) : (
          <ul className="history-list">
            {entries.map((entry) => (
              <li key={entry.id}>
                <div className="history-item">
                  <button
                    className="history-entry"
                    type="button"
                    onClick={() => onRestore(entry)}
                    disabled={loading}
                  >
                    <strong>
                      {entry.metadata.title || t.history.untitled}
                    </strong>
                    <span>
                      {t.history.entryMeta(
                        new Date(entry.editedAt).toLocaleString(),
                        entry.chapters.length,
                        entry.sourceType === "epub" ? "EPUB" : "URL",
                      )}
                    </span>
                  </button>
                  <button
                    className="history-overwrite"
                    type="button"
                    title={
                      canOverwrite
                        ? t.history.overwriteTooltipEnabled
                        : t.history.overwriteTooltipDisabled
                    }
                    onClick={() => confirmOverwrite(entry)}
                    disabled={loading || !canOverwrite}
                  >
                    {t.history.overwriteButton}
                  </button>
                  <button
                    className="history-delete"
                    type="button"
                    onClick={() => confirmDelete(entry)}
                    disabled={loading}
                  >
                    {t.history.deleteButton}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
