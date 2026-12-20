import { useEffect, useEffectEvent, useRef } from "react";
import { isSupportedBookUrl } from "~/config";
import { formatChapter } from "~/content/chapterEditor";
import type { EpubOptions } from "~/epub";
import { useBookDraft } from "~/hooks/useBookDraft";
import { useEditHistory } from "~/hooks/useEditHistory";
import { useWorkflowStatus } from "~/hooks/useWorkflowStatus";
import { type AppLocale, getTranslations } from "~/i18n";
import { type ExportFormat, exportBook } from "~/services/bookExporter";
import { importBookFromEpub, inspectBookFromUrl } from "~/services/bookSource";
import { findInitialBookUrl } from "~/services/browser";
import {
  collectSelectedChapters,
  fetchChapterContent,
} from "~/services/chapterContent";
import { translateChapterBatch } from "~/services/chapterTranslator";
import {
  releaseResourceLoader,
  resumePendingRenderedHtml,
} from "~/services/resourceLoader";
import { saveStoredChapter } from "~/services/storage";
import type {
  TranslationLanguage,
  TranslationModel,
  TranslationProvider,
  TranslationProviderConfig,
} from "~/translation";
import type {
  BookMetadata,
  Chapter,
  ChapterLink,
  EditHistoryEntry,
} from "~/types";

export interface TranslationTarget {
  provider: TranslationProvider;
  config: TranslationProviderConfig;
  model: TranslationModel;
  sourceLanguage: TranslationLanguage;
  targetLanguage: TranslationLanguage;
  batchSize: number;
}

export function useBookWorkflow(
  locale: AppLocale,
  epubOptions?: Partial<EpubOptions>,
) {
  const t = getTranslations(locale).workflow;
  const status = useWorkflowStatus();
  const draft = useBookDraft();
  const history = useEditHistory();
  const initialized = useRef(false);
  const batchTranslating = useRef(false);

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
      status.setProgress(t.unsavedChanges);
    }
  }

  function updateSelectedChapterUrls(urls: Set<string>) {
    if (draft.updateSelectedChapterUrls(urls)) {
      status.setProgress(t.unsavedChanges);
    }
  }

  async function inspect(
    sourceUrl = draft.metadata.sourceUrl,
    resumeVerification = false,
    refreshFromSource = false,
  ) {
    draft.resetBeforeLoad();
    status.beginTask(
      resumeVerification ? t.resumingVerification : t.readingBookInfo,
    );
    try {
      if (resumeVerification) await resumePendingRenderedHtml();
      status.clearResume();

      const book = await inspectBookFromUrl(sourceUrl, refreshFromSource);
      draft.applyScrapedBook(book);
      status.setProgress(t.foundChaptersUrl(book.chapters.length));
    } catch (reason) {
      draft.clearChapters();
      status.failTask(reason, t.readBookError, {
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
    status.beginTask(t.readingEpub);
    try {
      const imported = await importBookFromEpub(file);
      draft.applyImportedEpub(imported);
      status.setProgress(t.foundChaptersEpub(imported.chapters.length));
    } catch (reason) {
      draft.clearChapters();
      status.failTask(reason, t.readEpubError);
      status.setProgress("");
    } finally {
      status.finishTask();
    }
  }

  async function saveEdition(targetEditionId?: string) {
    status.beginTask(targetEditionId ? t.overwritingEdition : t.savingEdition);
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
        targetEditionId ? t.editionOverwritten : t.editionSaved,
      );
    } catch (reason) {
      status.failTask(
        reason,
        targetEditionId ? t.overwriteEditionError : t.saveEditionError,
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
    status.beginTask(t.loadingChapter(chapterLink.title));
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
      status.setProgress(t.loadedChapter(chapterLink.title));
      return chapter;
    } catch (reason) {
      status.failTask(reason, t.loadChapterError);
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
        ? t.deletedChapterSavedWarning(chapter.title)
        : t.deletedChapter(chapter.title),
    );
  }

  async function saveChapterEdit(chapter: Chapter): Promise<boolean> {
    status.beginTask(t.savingChapter);
    try {
      if (!draft.usingImportedEpub) {
        await saveStoredChapter(draft.metadata.sourceUrl, chapter);
      }
      draft.applySavedChapter(chapter);
      status.setProgress(t.savedChapter);
      return true;
    } catch (reason) {
      status.failTask(reason, t.saveChapterError);
      status.setProgress("");
      return false;
    } finally {
      status.finishTask();
    }
  }

  async function translateSingleChapter(
    chapter: Chapter,
    target: TranslationTarget,
  ): Promise<Chapter | undefined> {
    status.beginTask(
      t.translatingChapter(chapter.originalTitle ?? chapter.title),
    );
    try {
      const [translated] = await translateChapterBatch({
        provider: target.provider,
        config: target.config,
        model: target.model,
        sourceLanguage: target.sourceLanguage,
        targetLanguage: target.targetLanguage,
        chapters: [chapter],
      });
      if (!translated) return undefined;
      status.setProgress(t.translatedChapter(translated.title));
      return translated;
    } catch (reason) {
      status.failTask(reason, t.translateChapterError);
      status.setProgress("");
      return undefined;
    } finally {
      status.finishTask();
    }
  }

  async function translateSelectedChapters(target: TranslationTarget) {
    if (batchTranslating.current || !draft.selectedChapters.length) return;
    batchTranslating.current = true;
    status.beginTask(t.translatingBatch(draft.selectedChapters.length));
    try {
      const chaptersToTranslate = await collectSelectedChapters({
        sourceUrl: draft.metadata.sourceUrl,
        selectedChapters: draft.selectedChapters,
        usingImportedEpub: draft.usingImportedEpub,
        delayMs: draft.metadata.delayMs,
        randomDelayMs: draft.metadata.randomDelayMs,
        cache: draft.chapterCache.current,
        onProgress: (current, total, chapter) => {
          status.setProgress(t.crawlingChapter(current, total, chapter.title));
        },
      });

      status.setProgress(t.translatingBatch(chaptersToTranslate.length));
      const translatedChapters = await translateChapterBatch({
        provider: target.provider,
        config: target.config,
        model: target.model,
        sourceLanguage: target.sourceLanguage,
        targetLanguage: target.targetLanguage,
        chapters: chaptersToTranslate,
        batchSize: target.batchSize,
        onProgress: (start, end, total) => {
          status.setProgress(t.translatingBatchRange(start, end, total));
        },
        onBatchComplete: async (translatedBatch) => {
          if (!draft.usingImportedEpub) {
            for (const translated of translatedBatch) {
              await saveStoredChapter(draft.metadata.sourceUrl, translated);
            }
          }
          draft.applySavedChapters(translatedBatch);
        },
      });
      status.setProgress(t.translatedBatchCompleted(translatedChapters.length));
    } catch (reason) {
      status.failTask(reason, t.translateBatchError);
      status.setProgress("");
    } finally {
      await releaseResourceLoader();
      batchTranslating.current = false;
      status.finishTask();
    }
  }

  async function formatSelectedChapters() {
    if (!draft.selectedChapters.length) return;
    status.beginTask(t.formattingBatch(draft.selectedChapters.length));
    try {
      const chaptersToFormat = await collectSelectedChapters({
        sourceUrl: draft.metadata.sourceUrl,
        selectedChapters: draft.selectedChapters,
        usingImportedEpub: draft.usingImportedEpub,
        delayMs: draft.metadata.delayMs,
        randomDelayMs: draft.metadata.randomDelayMs,
        cache: draft.chapterCache.current,
        onProgress: (current, total, chapter) => {
          status.setProgress(t.crawlingChapter(current, total, chapter.title));
        },
      });

      status.setProgress(t.formattingBatch(chaptersToFormat.length));
      const formattedChapters = chaptersToFormat.map((chapter) =>
        formatChapter(chapter),
      );
      if (!draft.usingImportedEpub) {
        for (const formatted of formattedChapters) {
          await saveStoredChapter(draft.metadata.sourceUrl, formatted);
        }
      }
      draft.applySavedChapters(formattedChapters);
      status.setProgress(t.formattedBatchCompleted(formattedChapters.length));
    } catch (reason) {
      status.failTask(reason, t.formatBatchError);
      status.setProgress("");
    } finally {
      await releaseResourceLoader();
      status.finishTask();
    }
  }

  async function openEditHistory() {
    status.beginTask(t.loadingHistory);
    try {
      const entries = await history.openHistory();
      status.setProgress(t.loadedHistory(entries.length));
    } catch (reason) {
      status.failTask(reason, t.loadHistoryError);
    } finally {
      status.finishTask();
    }
  }

  async function deleteHistoryEntry(id: string) {
    status.beginTask(t.deletingEdition);
    try {
      await history.deleteEntry(id);
      draft.clearActiveEditionIfMatches(id);
      status.setProgress(t.deletedEdition);
    } catch (reason) {
      status.failTask(reason, t.deleteEditionError);
    } finally {
      status.finishTask();
    }
  }

  function restoreEdit(entry: EditHistoryEntry) {
    draft.applyRestoredEdition(entry);
    history.closeHistory();
    status.setError("");
    status.setProgress(
      t.restoredEdition(new Date(entry.editedAt).toLocaleString()),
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
          status.setProgress(t.crawlingChapter(current, total, chapter.title));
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

      status.setProgress(format === "epub" ? t.packagingEpub : t.packagingZip);
      const result = await exportBook(
        format,
        draft.metadata,
        exportChapters,
        {
          ...epubOptions,
          language: epubOptions?.language ?? locale,
        },
        (partNumber, totalParts) => {
          status.setProgress(
            totalParts > 1
              ? t.packagingEpubPart(partNumber, totalParts)
              : t.packagingEpub,
          );
        },
      );
      status.setProgress(
        result.fileCount > 1
          ? t.exportCompletedParts(exportChapters.length, result.fileCount)
          : t.exportCompleted(exportChapters.length),
      );
    } catch (reason) {
      status.failTask(
        reason,
        t.exportError(format === "epub" ? "EPUB" : "ZIP"),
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
      translateSingleChapter,
      translateSelectedChapters,
      formatSelectedChapters,
      download,
      continueAfterVerification,
    },
  };
}
