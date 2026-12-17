import type { EditHistoryEntry } from "~/types";
import "~/components/history/EditHistoryDialog.css";

interface EditHistoryDialogProps {
  entries: EditHistoryEntry[];
  loading: boolean;
  onClose: () => void;
  onRestore: (entry: EditHistoryEntry) => void;
  onDelete: (id: string) => void;
}

export function EditHistoryDialog({
  entries,
  loading,
  onClose,
  onRestore,
  onDelete,
}: EditHistoryDialogProps) {
  function confirmDelete(entry: EditHistoryEntry) {
    const title = entry.metadata.title || "Chưa đặt tên";
    if (window.confirm(`Xóa bản biên tập "${title}" khỏi lịch sử?`)) {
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
          <h2 id="history-title">Lịch sử biên tập</h2>
          <button className="secondary" type="button" onClick={onClose}>
            Đóng
          </button>
        </div>
        {entries.length === 0 ? (
          <p className="empty-history">Chưa có bản biên tập nào được lưu.</p>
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
                    <strong>{entry.metadata.title || "Chưa đặt tên"}</strong>
                    <span>
                      {new Date(entry.editedAt).toLocaleString()} ·{" "}
                      {entry.chapters.length} chương ·{" "}
                      {entry.sourceType === "epub" ? "EPUB" : "URL"}
                    </span>
                  </button>
                  <button
                    className="history-delete"
                    type="button"
                    onClick={() => confirmDelete(entry)}
                    disabled={loading}
                  >
                    Xóa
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
