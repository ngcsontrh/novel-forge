import type { ExportFormat } from "~/services/bookExporter";
import "~/components/export/ExportActions.css";

interface ExportActionsProps {
  loading: boolean;
  canSaveEdition: boolean;
  canExport: boolean;
  usingImportedEpub: boolean;
  onCompleteEditing: () => void;
  onDownload: (format: ExportFormat) => void;
  onOpenHistory: () => void;
}

export function ExportActions({
  loading,
  canSaveEdition,
  canExport,
  usingImportedEpub,
  onCompleteEditing,
  onDownload,
  onOpenHistory,
}: ExportActionsProps) {
  return (
    <>
      <div className="export-actions">
        <button
          className="edit-action"
          type="button"
          onClick={onCompleteEditing}
          disabled={!canSaveEdition}
        >
          {loading ? "Đang lưu…" : "Hoàn tất biên tập"}
        </button>
        <button
          className="download"
          type="button"
          onClick={() => onDownload("epub")}
          disabled={!canExport}
        >
          <span>↓</span>
          {loading ? "Đang xử lý…" : "Tạo và tải EPUB"}
        </button>
        <button
          className="download"
          type="button"
          onClick={() => onDownload("zip")}
          disabled={!canExport}
        >
          <span>↓</span>
          {loading ? "Đang xử lý…" : "Tải chương dạng ZIP"}
        </button>
      </div>
      <button
        className="history-action"
        type="button"
        onClick={onOpenHistory}
        disabled={loading}
      >
        Lịch sử biên tập
      </button>
      <p className="hint">
        {usingImportedEpub
          ? "Nội dung chương được chuẩn hóa khi xuất; định dạng và ảnh nhúng trong chương gốc có thể không được giữ lại."
          : "Chỉ tải nội dung bạn có quyền sử dụng. Có thể chuyển tab trong lúc crawl, nhưng đừng đóng trang này."}
      </p>
    </>
  );
}
