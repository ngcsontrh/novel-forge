import "~/App.css";
import { useState } from "react";
import { BookMetadataForm } from "~/components/book";
import { ChapterEditor, ChapterSelector } from "~/components/chapters";
import { useTheme } from "~/hooks/useTheme";
import { useBookWorkflow } from "~/hooks/useBookWorkflow";
import type { Chapter, ChapterLink } from "~/types";

function App() {
  const [epubFile, setEpubFile] = useState<File>();
  const [editingChapter, setEditingChapter] = useState<Chapter>();
  const {
    preference,
    setPreference,
    ready: themeReady,
    error: themeError,
  } = useTheme();
  const {
    chapters,
    canResume,
    continueAfterVerification,
    completeEditing,
    deleteHistoryEntry,
    download,
    editHistory,
    editingComplete,
    error,
    historyOpen,
    inspect,
    loadChapterForEditing,
    loading,
    metadata,
    openEditHistory,
    progress,
    ready,
    readUploadedEpub,
    restoreEdit,
    selectedChapterUrls,
    setError,
    setHistoryOpen,
    setSelectedChapterUrls,
    saveChapterEdit,
    switchToUrlSource,
    usingImportedEpub,
    updateMetadata,
  } = useBookWorkflow();

  async function openChapterEditor(chapter: ChapterLink) {
    const loadedChapter = await loadChapterForEditing(chapter);
    if (loadedChapter) setEditingChapter(loadedChapter);
  }

  return (
    <main className="app">
      <header>
        <img className="mark" src="/icons/logo.png" alt="" />
        <div>
          <h1>NovelForge</h1>
          <p>Chọn chương, tùy chỉnh thông tin và xuất EPUB hoặc ZIP</p>
        </div>
        <label className="theme-control">
          <span>Giao diện</span>
          <select
            aria-label="Giao diện"
            value={preference}
            disabled={!themeReady}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value === "system" || value === "light" || value === "dark")
                void setPreference(value);
            }}
          >
            <option value="system">Hệ thống</option>
            <option value="light">Sáng</option>
            <option value="dark">Tối</option>
          </select>
        </label>
      </header>

      {(progress || error || themeError) && (
        <div
          className={`status ${error || themeError ? "error" : ""}`}
          aria-live="polite"
        >
          {loading && <i />} {error || themeError || progress}
        </div>
      )}

      <section className="card source">
        <label htmlFor="source">URL trang truyện</label>
        <div className="source-row">
          <input
            id="source"
            type="url"
            placeholder="Dán URL truyện"
            value={metadata.sourceUrl}
            onChange={(event) => {
              switchToUrlSource();
              updateMetadata("sourceUrl", event.target.value);
            }}
            disabled={loading || canResume}
          />
          <button
            className="secondary"
            onClick={() =>
              void (canResume
                ? continueAfterVerification()
                : inspect(metadata.sourceUrl, false, true))
            }
            disabled={loading || !metadata.sourceUrl.trim()}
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
              onClick={() => epubFile && void readUploadedEpub(epubFile)}
              disabled={loading || !epubFile}
            >
              {usingImportedEpub ? "Đọc EPUB khác" : "Đọc EPUB"}
            </button>
          </div>
        </div>
      </section>

      <BookMetadataForm
        chapterCount={chapters.length}
        metadata={metadata}
        onChange={updateMetadata}
        onError={setError}
        usingImportedEpub={usingImportedEpub}
      />

      {chapters.length > 0 && (
        <ChapterSelector
          chapters={chapters}
          selectedUrls={selectedChapterUrls}
          onChange={setSelectedChapterUrls}
          canEditChapters={editingComplete}
          onEditChapter={(chapter) => void openChapterEditor(chapter)}
        />
      )}

      {editingChapter && (
        <ChapterEditor
          key={editingChapter.url}
          chapter={editingChapter}
          loading={loading}
          onClose={() => setEditingChapter(undefined)}
          onSave={saveChapterEdit}
        />
      )}

      <div className="export-actions">
        <button
          className="edit-action"
          onClick={() => void completeEditing()}
          disabled={
            loading || !metadata.title.trim() || selectedChapterUrls.size === 0
          }
        >
          {loading ? "Đang lưu…" : "Hoàn tất biên tập"}
        </button>
        <button
          className="download"
          onClick={() => void download("epub")}
          disabled={!ready}
        >
          <span>↓</span>
          {loading ? "Đang xử lý…" : "Tạo và tải EPUB"}
        </button>
        <button
          className="download"
          onClick={() => void download("zip")}
          disabled={!ready}
        >
          <span>↓</span>
          {loading ? "Đang xử lý…" : "Tải chương dạng ZIP"}
        </button>
      </div>
      <button
        className="history-action"
        onClick={() => void openEditHistory()}
        disabled={loading}
      >
        Lịch sử biên tập
      </button>
      {historyOpen && (
        <div
          className="history-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setHistoryOpen(false);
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
              <button
                className="secondary"
                onClick={() => setHistoryOpen(false)}
              >
                Đóng
              </button>
            </div>
            {editHistory.length === 0 ? (
              <p className="empty-history">
                Chưa có bản biên tập nào được lưu.
              </p>
            ) : (
              <ul className="history-list">
                {editHistory.map((entry) => (
                  <li key={entry.id}>
                    <div className="history-item">
                      <button
                        className="history-entry"
                        onClick={() => restoreEdit(entry)}
                        disabled={loading}
                      >
                        <strong>
                          {entry.metadata.title || "Chưa đặt tên"}
                        </strong>
                        <span>
                          {new Date(entry.editedAt).toLocaleString()} ·{" "}
                          {entry.chapters.length} chương ·{" "}
                          {entry.sourceType === "epub" ? "EPUB" : "URL"}
                        </span>
                      </button>
                      <button
                        className="history-delete"
                        onClick={() => {
                          const title = entry.metadata.title || "Chưa đặt tên";
                          if (
                            window.confirm(
                              `Xóa bản biên tập "${title}" khỏi lịch sử?`,
                            )
                          ) {
                            void deleteHistoryEntry(entry.id);
                          }
                        }}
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
      )}
      <p className="hint">
        {usingImportedEpub
          ? "Nội dung chương được chuẩn hóa khi xuất; định dạng và ảnh nhúng trong chương gốc có thể không được giữ lại."
          : "Chỉ tải nội dung bạn có quyền sử dụng. Có thể chuyển tab trong lúc crawl, nhưng đừng đóng trang này."}
      </p>
    </main>
  );
}

export default App;
