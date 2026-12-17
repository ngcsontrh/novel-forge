import { useEffect, useEffectEvent, useRef } from "react";
import { isSupportedBookUrl } from "~/config";
import type { EpubOptions } from "~/epub";
import { useBookDraft } from "~/hooks/useBookDraft";
import { useEditHistory } from "~/hooks/useEditHistory";
import { useWorkflowStatus } from "~/hooks/useWorkflowStatus";
import { type ExportFormat, exportBook } from "~/services/bookExporter";
import { importBookFromEpub, inspectBookFromUrl } from "~/services/bookSource";
import { findInitialBookUrl } from "~/services/browser";
import {
  collectSelectedChapters,
  fetchChapterContent,
} from "~/services/chapterContent";
import {
  releaseResourceLoader,
  resumePendingRenderedHtml,
} from "~/services/resourceLoader";
import { saveStoredChapter } from "~/services/storage";
import type {
  BookMetadata,
  Chapter,
  ChapterLink,
  EditHistoryEntry,
} from "~/types";

const UNSAVED_CHANGES_MESSAGE =
  "Có thay đổi chưa lưu. Hãy lưu biên tập để bật lại nút xuất.";

export function useBookWorkflow(epubOptions?: Partial<EpubOptions>) {
  const status = useWorkflowStatus();
  const draft = useBookDraft();
  const history = useEditHistory();
  const initialized = useRef(false);

  const canExport = Boolean(
    draft.editingComplete &&
    draft.metadata.title.trim() &&
    draft.selectedChapterUrls.size &&
    !status.loading,
  );

  const initializeSource = useEffectEvent(() => {
    void findInitialBookUrl().then((sourceUrl) => {
      if (!sourceUrl) return;
      draft.setInitialSourceUrl(sourceUrl);
      if (isSupportedBookUrl(sourceUrl)) void inspect(sourceUrl);
    });
  });

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    initializeSource();
  }, []);

  function updateMetadata<K extends keyof BookMetadata>(
    key: K,
    value: BookMetadata[K],
  ) {
    if (draft.updateMetadata(key, value)) {
      status.setProgress(UNSAVED_CHANGES_MESSAGE);
    }
  }

  function updateSelectedChapterUrls(urls: Set<string>) {
    if (draft.updateSelectedChapterUrls(urls)) {
      status.setProgress(UNSAVED_CHANGES_MESSAGE);
    }
  }

  async function inspect(
    sourceUrl = draft.metadata.sourceUrl,
    resumeVerification = false,
    refreshFromSource = false,
  ) {
    draft.resetBeforeLoad();
    status.beginTask(
      resumeVerification
        ? "Đang tiếp tục xác minh…"
        : "Đang đọc thông tin truyện…",
    );
    try {
      if (resumeVerification) await resumePendingRenderedHtml();
      status.clearResume();

      const book = await inspectBookFromUrl(sourceUrl, refreshFromSource);
      draft.applyScrapedBook(book);
      status.setProgress(
        `Đã tìm thấy ${book.chapters.length} chương. Biên tập thông tin rồi lưu bản biên tập để bật nút xuất.`,
      );
    } catch (reason) {
      draft.clearChapters();
      status.failTask(reason, "Có lỗi khi đọc trang truyện.", {
        type: "inspect",
      });
      status.setProgress("");
    } finally {
      await releaseResourceLoader();
      status.finishTask();
    }
  }

  async function readUploadedEpub(file: File) {
    draft.resetBeforeLoad();
    status.beginTask("Đang đọc thông tin và chương trong EPUB…");
    try {
      const imported = await importBookFromEpub(file);
      draft.applyImportedEpub(imported);
      status.setProgress(
        `Đã tìm thấy ${imported.chapters.length} chương trong EPUB. Biên tập thông tin rồi lưu bản biên tập để bật nút xuất.`,
      );
    } catch (reason) {
      draft.clearChapters();
      status.failTask(reason, "Không thể đọc EPUB.");
      status.setProgress("");
    } finally {
      status.finishTask();
    }
  }

  async function saveEdition(targetEditionId?: string) {
    status.beginTask(
      targetEditionId ? "Đang ghi đè bản biên tập…" : "Đang lưu bản biên tập…",
    );
    try {
      const entry = await history.saveSnapshot({
        id: targetEditionId,
        sourceType: draft.usingImportedEpub ? "epub" : "url",
        metadata: draft.metadata,
        chapters: draft.chapters,
        selectedChapterUrls: draft.selectedChapterUrls,
        cachedChapters: draft.chapterCache.current,
        includeStoredChapters: true,
      });
      draft.markEditingSaved(entry.id);
      status.setProgress(
        targetEditionId
          ? "Đã ghi đè bản biên tập. Bạn có thể tạo EPUB hoặc ZIP."
          : "Đã lưu bản biên tập. Bạn có thể tạo EPUB hoặc ZIP.",
      );
    } catch (reason) {
      status.failTask(
        reason,
        targetEditionId
          ? "Không thể ghi đè bản biên tập."
          : "Không thể lưu bản biên tập.",
      );
      status.setProgress("");
    } finally {
      status.finishTask();
    }
  }

  function completeEditing() {
    return saveEdition();
  }

  function overwriteHistoryEntry(id: string) {
    return saveEdition(id);
  }

  async function loadChapterForEditing(
    chapterLink: ChapterLink,
  ): Promise<Chapter | undefined> {
    status.beginTask(`Đang tải nội dung: ${chapterLink.title}`);
    try {
      const chapter = await fetchChapterContent({
        sourceUrl: draft.metadata.sourceUrl,
        chapterLink,
        usingImportedEpub: draft.usingImportedEpub,
        delayMs: draft.metadata.delayMs,
        randomDelayMs: draft.metadata.randomDelayMs,
        cache: draft.chapterCache.current,
        onProgress: status.setProgress,
      });
      status.setProgress(`Đã tải nội dung: ${chapterLink.title}`);
      return chapter;
    } catch (reason) {
      status.failTask(reason, "Không thể tải nội dung chương.");
      status.setProgress("");
      return undefined;
    } finally {
      await releaseResourceLoader();
      status.finishTask();
    }
  }

  function deleteChapter(chapter: ChapterLink) {
    const wasComplete = draft.removeChapter(chapter.url);
    status.setError("");
    status.setProgress(
      wasComplete
        ? `Đã xóa chương "${chapter.title}". Hãy lưu biên tập để cập nhật bản xuất.`
        : `Đã xóa chương "${chapter.title}".`,
    );
  }

  async function saveChapterEdit(chapter: Chapter): Promise<boolean> {
    status.beginTask("Đang lưu chương…");
    try {
      if (!draft.usingImportedEpub) {
        await saveStoredChapter(draft.metadata.sourceUrl, chapter);
      }
      draft.applySavedChapter(chapter);
      status.setProgress(
        "Đã lưu chương. Hãy lưu biên tập để cập nhật bản xuất.",
      );
      return true;
    } catch (reason) {
      status.failTask(reason, "Không thể lưu nội dung chương.");
      status.setProgress("");
      return false;
    } finally {
      status.finishTask();
    }
  }

  async function openEditHistory() {
    status.beginTask("Đang tải lịch sử biên tập…");
    try {
      const entries = await history.openHistory();
      status.setProgress(`Đã tải ${entries.length} bản biên tập.`);
    } catch (reason) {
      status.failTask(reason, "Không thể đọc lịch sử biên tập.");
    } finally {
      status.finishTask();
    }
  }

  async function deleteHistoryEntry(id: string) {
    status.beginTask("Đang xóa bản biên tập…");
    try {
      await history.deleteEntry(id);
      draft.clearActiveEditionIfMatches(id);
      status.setProgress("Đã xóa bản biên tập.");
    } catch (reason) {
      status.failTask(reason, "Không thể xóa bản biên tập.");
    } finally {
      status.finishTask();
    }
  }

  function restoreEdit(entry: EditHistoryEntry) {
    draft.applyRestoredEdition(entry);
    history.closeHistory();
    status.setError("");
    status.setProgress(
      `Đã mở bản biên tập ngày ${new Date(entry.editedAt).toLocaleString()}.`,
    );
  }

  async function download(
    format: ExportFormat = "epub",
    resumeVerification = false,
  ) {
    status.beginTask(status.progress);
    try {
      if (resumeVerification) await resumePendingRenderedHtml();
      status.clearResume();

      const exportChapters = await collectSelectedChapters({
        sourceUrl: draft.metadata.sourceUrl,
        selectedChapters: draft.selectedChapters,
        usingImportedEpub: draft.usingImportedEpub,
        delayMs: draft.metadata.delayMs,
        randomDelayMs: draft.metadata.randomDelayMs,
        cache: draft.chapterCache.current,
        onProgress: (current, total, chapter) => {
          status.setProgress(
            `Đang tải chương ${current}/${total}: ${chapter.title}`,
          );
        },
      });

      if (!draft.usingImportedEpub && draft.activeEditionId.current) {
        await history.saveSnapshot({
          id: draft.activeEditionId.current,
          sourceType: "url",
          metadata: draft.metadata,
          chapters: draft.chapters,
          selectedChapterUrls: draft.selectedChapterUrls,
          cachedChapters: draft.chapterCache.current,
        });
      }

      status.setProgress(
        format === "epub"
          ? "Đang đóng gói EPUB…"
          : "Đang đóng gói các chương vào ZIP…",
      );
      await exportBook(format, draft.metadata, exportChapters, epubOptions);
      status.setProgress(`Hoàn tất ${exportChapters.length} chương.`);
    } catch (reason) {
      status.failTask(
        reason,
        `Không thể tạo ${format === "epub" ? "EPUB" : "ZIP"}.`,
        { type: "download", format },
      );
    } finally {
      await releaseResourceLoader();
      status.finishTask();
    }
  }

  function continueAfterVerification() {
    const action = status.getResumeAction();
    return action.type === "download"
      ? download(action.format, true)
      : inspect(draft.metadata.sourceUrl, true);
  }

  return {
    draft: {
      metadata: draft.metadata,
      chapters: draft.chapters,
      selectedChapterUrls: draft.selectedChapterUrls,
      usingImportedEpub: draft.usingImportedEpub,
      editingComplete: draft.editingComplete,
      canExport,
    },
    status: {
      loading: status.loading,
      progress: status.progress,
      error: status.error,
      canResume: status.canResume,
      setError: status.setError,
    },
    history: {
      entries: history.entries,
      isOpen: history.isOpen,
      open: openEditHistory,
      close: history.closeHistory,
      restore: restoreEdit,
      overwriteEntry: overwriteHistoryEntry,
      deleteEntry: deleteHistoryEntry,
    },
    actions: {
      updateMetadata,
      updateSelectedChapterUrls,
      switchToUrlSource: draft.switchToUrlSource,
      inspect,
      readUploadedEpub,
      completeEditing,
      loadChapterForEditing,
      saveChapterEdit,
      deleteChapter,
      download,
      continueAfterVerification,
    },
  };
}
