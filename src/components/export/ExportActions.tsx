import { useI18n } from "~/i18n/context";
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
  const { t } = useI18n();

  return (
    <>
      <div className="export-actions">
        <button
          className="edit-action"
          type="button"
          onClick={onCompleteEditing}
          disabled={!canSaveEdition}
        >
          {loading ? t.exportActions.saving : t.exportActions.completeEditing}
        </button>
        <button
          className="download"
          type="button"
          onClick={() => onDownload("epub")}
          disabled={!canExport}
        >
          <span>↓</span>
          {loading ? t.exportActions.processing : t.exportActions.downloadEpub}
        </button>
        <button
          className="download"
          type="button"
          onClick={() => onDownload("zip")}
          disabled={!canExport}
        >
          <span>↓</span>
          {loading ? t.exportActions.processing : t.exportActions.downloadZip}
        </button>
      </div>
      <button
        className="history-action"
        type="button"
        onClick={onOpenHistory}
        disabled={loading}
      >
        {t.exportActions.editHistory}
      </button>
      <p className="hint">
        {usingImportedEpub
          ? t.exportActions.hintImportedEpub
          : t.exportActions.hintUrlSource}
      </p>
    </>
  );
}
