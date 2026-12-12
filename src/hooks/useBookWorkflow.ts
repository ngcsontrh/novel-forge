import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_CRAWL_DELAY_MS, isSupportedBookUrl } from "~/config";
import { buildEpub, readEpub, safeFilename } from "~/epub";
import { buildTextArchive, safeZipFilename } from "~/export/textArchive";
import {
  findInitialBookUrl,
  rememberBookUrl,
  saveBlob,
} from "~/services/browser";
import {
  deleteEditHistory as removeEditHistory,
  loadEditHistory as readEditHistory,
  loadSavedBook,
  loadStoredChapters,
  saveBook,
  saveEditHistory,
  saveStoredChapter,
} from "~/services/bookStorage";
import { crawlChapters } from "~/services/chapterCrawler";
import {
  PendingVerificationError,
  releaseResourceLoader,
  resumePendingRenderedHtml,
} from "~/services/resourceLoader";
import { requireSiteForBookUrl } from "~/sites";
import type {
  BookMetadata,
  Chapter,
  ChapterLink,
  EditHistoryEntry,
} from "~/types";

const INITIAL_METADATA: BookMetadata = {
  sourceUrl: "",
  title: "",
  author: "",
  description: "",
  tags: "",
  delayMs: DEFAULT_CRAWL_DELAY_MS,
  randomDelayMs: 0,
};

type ExportFormat = "epub" | "zip";

function errorMessage(reason: unknown, fallback: string) {
  return reason instanceof Error ? reason.message : fallback;
}

export function useBookWorkflow() {
  const [metadata, setMetadata] = useState(INITIAL_METADATA);
  const [chapters, setChapters] = useState<ChapterLink[]>([]);
  const [selectedChapterUrls, setSelectedChapterUrls] = useState<Set<string>>(
    new Set(),
  );
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [canResume, setCanResume] = useState(false);
  const downloadedChapters = useRef(new Map<string, Chapter>());
  const availableChapters = useRef(new Map<string, Chapter>());
  const activeEditionId = useRef<string | undefined>(undefined);
  const resumeOperation = useRef<"inspect" | "download">("inspect");
  const resumeExportFormat = useRef<ExportFormat>("epub");
  const initialized = useRef(false);
  const [usingImportedEpub, setUsingImportedEpub] = useState(false);
  const [editingComplete, setEditingComplete] = useState(false);
  const [editHistory, setEditHistory] = useState<EditHistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  const selectedChapters = useMemo(
    () => chapters.filter((chapter) => selectedChapterUrls.has(chapter.url)),
    [chapters, selectedChapterUrls],
  );
  const ready = Boolean(
    editingComplete &&
    metadata.title.trim() &&
    selectedChapterUrls.size &&
    !loading,
  );

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    void findInitialBookUrl().then((sourceUrl) => {
      if (!sourceUrl) return;
      setMetadata((current) => ({ ...current, sourceUrl }));
      if (isSupportedBookUrl(sourceUrl)) void inspect(sourceUrl);
    });
  }, []);

  function updateMetadata<K extends keyof BookMetadata>(
    key: K,
    value: BookMetadata[K],
  ) {
    if (key === "sourceUrl" && value !== metadata.sourceUrl) {
      availableChapters.current.clear();
      downloadedChapters.current.clear();
    }
    setMetadata((current) => ({ ...current, [key]: value }));
    if (editingComplete)
      setProgress(
        "Có thay đổi chưa lưu. Hãy lưu biên tập để bật lại nút xuất.",
      );
    setEditingComplete(false);
    activeEditionId.current = undefined;
  }

  function updateSelectedChapterUrls(urls: Set<string>) {
    setSelectedChapterUrls(urls);
    if (editingComplete)
      setProgress(
        "Có thay đổi chưa lưu. Hãy lưu biên tập để bật lại nút xuất.",
      );
    setEditingComplete(false);
    activeEditionId.current = undefined;
  }

  async function inspect(
    sourceUrl = metadata.sourceUrl,
    resumeVerification = false,
    refreshFromSource = false,
  ) {
    availableChapters.current.clear();
    activeEditionId.current = undefined;
    setEditingComplete(false);
    setUsingImportedEpub(false);
    setLoading(true);
    setError("");
    setProgress(
      resumeVerification
        ? "Đang tiếp tục xác minh…"
        : "Đang đọc thông tin truyện…",
    );
    try {
      if (resumeVerification) await resumePendingRenderedHtml();
      setCanResume(false);
      const site = requireSiteForBookUrl(sourceUrl.trim());
      const normalizedUrl = site.normalizeBookUrl(sourceUrl.trim());
      const savedBook = await loadSavedBook(normalizedUrl);
      const book =
        savedBook && !refreshFromSource
          ? savedBook
          : await site.readBook(normalizedUrl);
      if (!book.chapters.length)
        throw new Error("Không tìm thấy chương nào trên trang truyện.");

      if (!savedBook || refreshFromSource) await saveBook(normalizedUrl, book);
      setMetadata(book.metadata);
      setChapters(book.chapters);
      setSelectedChapterUrls(
        new Set(book.chapters.map((chapter) => chapter.url)),
      );
      await rememberBookUrl(book.metadata.sourceUrl);
      setProgress(
        `Đã tìm thấy ${book.chapters.length} chương. Biên tập thông tin rồi lưu bản biên tập để bật nút xuất.`,
      );
    } catch (reason) {
      setChapters([]);
      setSelectedChapterUrls(new Set());
      setError(errorMessage(reason, "Có lỗi khi đọc trang truyện."));
      setCanResume(reason instanceof PendingVerificationError);
      if (reason instanceof PendingVerificationError)
        resumeOperation.current = "inspect";
      setProgress("");
    } finally {
      await releaseResourceLoader();
      setLoading(false);
    }
  }

  async function readUploadedEpub(file: File) {
    availableChapters.current.clear();
    activeEditionId.current = undefined;
    setEditingComplete(false);
    setUsingImportedEpub(false);
    setLoading(true);
    setError("");
    setProgress("Đang đọc thông tin và chương trong EPUB…");
    try {
      const imported = await readEpub(file, file.name.replace(/\.epub$/i, ""));
      availableChapters.current = new Map(
        imported.chapters.map((chapter) => [chapter.url, chapter]),
      );
      setUsingImportedEpub(true);
      setMetadata(imported.metadata);
      setChapters(
        imported.chapters.map(({ title, url, volumeTitle }) => ({
          title,
          url,
          volumeTitle,
        })),
      );
      setSelectedChapterUrls(
        new Set(imported.chapters.map((chapter) => chapter.url)),
      );
      setProgress(
        `Đã tìm thấy ${imported.chapters.length} chương trong EPUB. Biên tập thông tin rồi lưu bản biên tập để bật nút xuất.`,
      );
    } catch (reason) {
      setChapters([]);
      setSelectedChapterUrls(new Set());
      setError(errorMessage(reason, "Không thể đọc EPUB."));
      setProgress("");
    } finally {
      setLoading(false);
    }
  }

  function switchToUrlSource() {
    if (!usingImportedEpub) return;
    availableChapters.current.clear();
    activeEditionId.current = undefined;
    setEditingComplete(false);
    setUsingImportedEpub(false);
    setChapters([]);
    setSelectedChapterUrls(new Set());
  }

  async function completeEditing() {
    setLoading(true);
    setError("");
    setProgress("Đang lưu bản biên tập…");
    try {
      const chapterContents = new Map(availableChapters.current);
      if (!usingImportedEpub && metadata.sourceUrl.trim()) {
        const stored = await loadStoredChapters(metadata.sourceUrl);
        stored.forEach((chapter) => chapterContents.set(chapter.url, chapter));
      }

      const entry: EditHistoryEntry = {
        id: crypto.randomUUID(),
        editedAt: Date.now(),
        sourceType: usingImportedEpub ? "epub" : "url",
        metadata: { ...metadata },
        chapters: [...chapters],
        selectedChapterUrls: [...selectedChapterUrls],
        chapterContents: [...chapterContents.values()],
      };
      await saveEditHistory(entry);
      activeEditionId.current = entry.id;
      setEditingComplete(true);
      setProgress("Đã lưu bản biên tập. Bạn có thể tạo EPUB hoặc ZIP.");
    } catch (reason) {
      setError(errorMessage(reason, "Không thể lưu bản biên tập."));
      setProgress("");
    } finally {
      setLoading(false);
    }
  }

  async function loadChapterForEditing(
    chapterLink: ChapterLink,
  ): Promise<Chapter | undefined> {
    setLoading(true);
    setError("");
    setProgress(`Đang tải nội dung: ${chapterLink.title}`);
    try {
      const cachedChapter = availableChapters.current.get(chapterLink.url);
      if (cachedChapter) {
        setProgress(`Đã tải nội dung: ${chapterLink.title}`);
        return cachedChapter;
      }

      if (usingImportedEpub) {
        throw new Error("Không tìm thấy nội dung chương trong EPUB.");
      }

      const storedChapters = await loadStoredChapters(metadata.sourceUrl);
      const storedChapter = storedChapters.find(
        (chapter) => chapter.url === chapterLink.url,
      );
      if (storedChapter) {
        availableChapters.current.set(storedChapter.url, storedChapter);
        downloadedChapters.current.set(storedChapter.url, storedChapter);
        setProgress(`Đã tải nội dung: ${chapterLink.title}`);
        return storedChapter;
      }

      const [chapter] = await crawlChapters(
        requireSiteForBookUrl(metadata.sourceUrl),
        [chapterLink],
        metadata.delayMs,
        () => setProgress(`Đang tải nội dung: ${chapterLink.title}`),
        metadata.randomDelayMs,
      );
      await saveStoredChapter(metadata.sourceUrl, chapter);
      availableChapters.current.set(chapter.url, chapter);
      downloadedChapters.current.set(chapter.url, chapter);
      setProgress(`Đã tải nội dung: ${chapterLink.title}`);
      return chapter;
    } catch (reason) {
      setError(errorMessage(reason, "Không thể tải nội dung chương."));
      setProgress("");
      return undefined;
    } finally {
      await releaseResourceLoader();
      setLoading(false);
    }
  }

  async function saveChapterEdit(chapter: Chapter): Promise<boolean> {
    setLoading(true);
    setError("");
    setProgress("Đang lưu chương…");
    try {
      const updatedChapter = chapter;
      if (!usingImportedEpub)
        await saveStoredChapter(metadata.sourceUrl, updatedChapter);
      availableChapters.current.set(updatedChapter.url, updatedChapter);
      downloadedChapters.current.set(updatedChapter.url, updatedChapter);
      setChapters((current) =>
        current.map((item) =>
          item.url === updatedChapter.url
            ? { ...item, title: updatedChapter.title }
            : item,
        ),
      );
      activeEditionId.current = undefined;
      setEditingComplete(false);
      setProgress("Đã lưu chương. Hãy lưu biên tập để cập nhật bản xuất.");
      return true;
    } catch (reason) {
      setError(errorMessage(reason, "Không thể lưu nội dung chương."));
      setProgress("");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function openEditHistory() {
    setLoading(true);
    setError("");
    setProgress("Đang tải lịch sử biên tập…");
    try {
      const entries = await readEditHistory();
      setEditHistory(entries);
      setHistoryOpen(true);
      setProgress(`Đã tải ${entries.length} bản biên tập.`);
    } catch (reason) {
      setError(errorMessage(reason, "Không thể đọc lịch sử biên tập."));
    } finally {
      setLoading(false);
    }
  }

  async function deleteHistoryEntry(id: string) {
    setLoading(true);
    setError("");
    setProgress("Đang xóa bản biên tập…");
    try {
      await removeEditHistory(id);
      setEditHistory((entries) => entries.filter((entry) => entry.id !== id));
      if (activeEditionId.current === id) activeEditionId.current = undefined;
      setProgress("Đã xóa bản biên tập.");
    } catch (reason) {
      setError(errorMessage(reason, "Không thể xóa bản biên tập."));
    } finally {
      setLoading(false);
    }
  }

  function restoreEdit(entry: EditHistoryEntry) {
    availableChapters.current = new Map(
      entry.chapterContents.map((chapter) => [chapter.url, chapter]),
    );
    downloadedChapters.current = new Map(availableChapters.current);
    activeEditionId.current = entry.id;
    setMetadata(entry.metadata);
    setChapters(entry.chapters);
    setSelectedChapterUrls(new Set(entry.selectedChapterUrls));
    setUsingImportedEpub(entry.sourceType === "epub");
    setEditingComplete(true);
    setHistoryOpen(false);
    setError("");
    setProgress(
      `Đã mở bản biên tập ngày ${new Date(entry.editedAt).toLocaleString()}.`,
    );
  }

  async function download(
    format: ExportFormat = "epub",
    resumeVerification = false,
  ) {
    resumeExportFormat.current = format;
    setLoading(true);
    setError("");
    try {
      if (resumeVerification) await resumePendingRenderedHtml();
      setCanResume(false);
      const exportChapters = await prepareSelectedChapters();

      setProgress(
        format === "epub"
          ? "Đang đóng gói EPUB…"
          : "Đang đóng gói các chương vào ZIP…",
      );
      const blob =
        format === "epub"
          ? await buildEpub(metadata, exportChapters)
          : await buildTextArchive(exportChapters);
      await saveBlob(
        blob,
        format === "epub"
          ? safeFilename(metadata.title)
          : safeZipFilename(metadata.title),
      );
      setProgress(`Hoàn tất ${exportChapters.length} chương.`);
    } catch (reason) {
      setError(
        errorMessage(
          reason,
          `Không thể tạo ${format === "epub" ? "EPUB" : "ZIP"}.`,
        ),
      );
      setCanResume(reason instanceof PendingVerificationError);
      if (reason instanceof PendingVerificationError) {
        resumeOperation.current = "download";
      }
    } finally {
      await releaseResourceLoader();
      setLoading(false);
    }
  }

  async function prepareSelectedChapters() {
    if (usingImportedEpub) {
      const imported = selectedChapters
        .map((chapter) => availableChapters.current.get(chapter.url))
        .filter((chapter): chapter is Chapter => Boolean(chapter));
      if (imported.length !== selectedChapters.length) {
        throw new Error(
          "Không tìm thấy nội dung của một số chương trong EPUB.",
        );
      }
      return imported;
    }

    const storedChapters = await loadStoredChapters(metadata.sourceUrl);
    downloadedChapters.current = new Map(
      storedChapters.map((chapter) => [chapter.url, chapter]),
    );
    storedChapters.forEach((chapter) =>
      availableChapters.current.set(chapter.url, chapter),
    );
    const storedCount = selectedChapters.filter((chapter) =>
      downloadedChapters.current.has(chapter.url),
    ).length;
    const chaptersToCrawl = selectedChapters.filter(
      (chapter) => !downloadedChapters.current.has(chapter.url),
    );
    await crawlChapters(
      requireSiteForBookUrl(metadata.sourceUrl),
      chaptersToCrawl,
      metadata.delayMs,
      (completed, _total, chapter) => {
        setProgress(
          `Đang tải chương ${storedCount + completed + 1}/${selectedChapters.length}: ${chapter.title}`,
        );
      },
      metadata.randomDelayMs,
      async (chapter) => {
        downloadedChapters.current.set(chapter.url, chapter);
        availableChapters.current.set(chapter.url, chapter);
        await saveStoredChapter(metadata.sourceUrl, chapter);
      },
    );

    const chaptersWithContent = selectedChapters
      .map((chapter) => downloadedChapters.current.get(chapter.url))
      .filter((chapter): chapter is Chapter => Boolean(chapter));
    if (chaptersWithContent.length !== selectedChapters.length) {
      throw new Error(
        "Một số chương chưa tải xong; hãy tiếp tục tải để thử lại.",
      );
    }

    await persistActiveEdition();
    return chaptersWithContent;
  }

  async function persistActiveEdition() {
    if (!activeEditionId.current) return;
    await saveEditHistory({
      id: activeEditionId.current,
      editedAt: Date.now(),
      sourceType: "url",
      metadata: { ...metadata },
      chapters: [...chapters],
      selectedChapterUrls: [...selectedChapterUrls],
      chapterContents: [...availableChapters.current.values()],
    });
  }

  function continueAfterVerification() {
    return resumeOperation.current === "download"
      ? download(resumeExportFormat.current, true)
      : inspect(metadata.sourceUrl, true);
  }

  return {
    canResume,
    chapters,
    completeEditing,
    continueAfterVerification,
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
    setSelectedChapterUrls: updateSelectedChapterUrls,
    setHistoryOpen,
    saveChapterEdit,
    switchToUrlSource,
    usingImportedEpub,
    updateMetadata,
  };
}
