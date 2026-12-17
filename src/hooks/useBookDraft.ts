import { useMemo, useRef, useState } from "react";
import {
  removeChapterFromList,
  updateChapterInList,
} from "~/components/chapters/selection";
import { DEFAULT_CRAWL_DELAY_MS } from "~/config";
import type { ImportedEpubBook } from "~/services/bookSource";
import type {
  BookMetadata,
  Chapter,
  ChapterLink,
  EditHistoryEntry,
  ScrapedBook,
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

export function useBookDraft() {
  const [metadata, setMetadata] = useState<BookMetadata>(INITIAL_METADATA);
  const [chapters, setChapters] = useState<ChapterLink[]>([]);
  const [selectedChapterUrls, setSelectedChapterUrls] = useState<Set<string>>(
    () => new Set(),
  );
  const [usingImportedEpub, setUsingImportedEpub] = useState(false);
  const [editingComplete, setEditingComplete] = useState(false);

  const chapterCache = useRef(new Map<string, Chapter>());
  const activeEditionId = useRef<string | undefined>(undefined);

  const selectedChapters = useMemo(
    () => chapters.filter((chapter) => selectedChapterUrls.has(chapter.url)),
    [chapters, selectedChapterUrls],
  );

  function markDraftDirty(): boolean {
    const wasComplete = editingComplete;
    setEditingComplete(false);
    activeEditionId.current = undefined;
    return wasComplete;
  }

  function updateMetadata<K extends keyof BookMetadata>(
    key: K,
    value: BookMetadata[K],
  ): boolean {
    if (key === "sourceUrl" && value !== metadata.sourceUrl) {
      chapterCache.current.clear();
    }
    setMetadata((current) => ({ ...current, [key]: value }));
    return markDraftDirty();
  }

  function setInitialSourceUrl(sourceUrl: string) {
    setMetadata((current) => ({ ...current, sourceUrl }));
  }

  function updateSelectedChapterUrls(urls: Set<string>): boolean {
    setSelectedChapterUrls(urls);
    return markDraftDirty();
  }

  function resetBeforeLoad() {
    chapterCache.current.clear();
    activeEditionId.current = undefined;
    setEditingComplete(false);
    setUsingImportedEpub(false);
  }

  function clearChapters() {
    setChapters([]);
    setSelectedChapterUrls(new Set());
  }

  function applyScrapedBook(book: ScrapedBook) {
    setMetadata(book.metadata);
    setChapters(book.chapters);
    setSelectedChapterUrls(
      new Set(book.chapters.map((chapter) => chapter.url)),
    );
  }

  function applyImportedEpub(imported: ImportedEpubBook) {
    chapterCache.current = new Map(imported.chapterMap);
    setUsingImportedEpub(true);
    setMetadata(imported.metadata);
    setChapters(imported.chapters);
    setSelectedChapterUrls(
      new Set(imported.chapters.map((chapter) => chapter.url)),
    );
  }

  function switchToUrlSource() {
    if (!usingImportedEpub) return;
    resetBeforeLoad();
    clearChapters();
  }

  function applySavedChapter(updatedChapter: Chapter) {
    chapterCache.current.set(updatedChapter.url, updatedChapter);
    setChapters((current) =>
      updateChapterInList(current, updatedChapter.url, updatedChapter.title),
    );
    activeEditionId.current = undefined;
    setEditingComplete(false);
  }

  function applySavedChapters(updatedChapters: Chapter[]) {
    if (!updatedChapters.length) return;
    const titleByUrl = new Map<string, string>();
    updatedChapters.forEach((chapter) => {
      chapterCache.current.set(chapter.url, chapter);
      titleByUrl.set(chapter.url, chapter.title);
    });
    setChapters((current) =>
      current.map((item) => {
        const nextTitle = titleByUrl.get(item.url);
        return nextTitle !== undefined ? { ...item, title: nextTitle } : item;
      }),
    );
    activeEditionId.current = undefined;
    setEditingComplete(false);
  }

  function removeChapter(chapterUrl: string): boolean {
    chapterCache.current.delete(chapterUrl);
    const next = removeChapterFromList(
      chapters,
      selectedChapterUrls,
      chapterUrl,
    );
    setChapters(next.chapters);
    setSelectedChapterUrls(next.selectedUrls);
    return markDraftDirty();
  }

  function markEditingSaved(editionId: string) {
    activeEditionId.current = editionId;
    setEditingComplete(true);
  }

  function clearActiveEditionIfMatches(editionId: string) {
    if (activeEditionId.current === editionId) {
      activeEditionId.current = undefined;
    }
  }

  function applyRestoredEdition(entry: EditHistoryEntry) {
    chapterCache.current = new Map(
      entry.chapterContents.map((chapter) => [chapter.url, chapter]),
    );
    activeEditionId.current = entry.id;
    setMetadata(entry.metadata);
    setChapters(entry.chapters);
    setSelectedChapterUrls(new Set(entry.selectedChapterUrls));
    setUsingImportedEpub(entry.sourceType === "epub");
    setEditingComplete(true);
  }

  return {
    metadata,
    chapters,
    selectedChapterUrls,
    selectedChapters,
    usingImportedEpub,
    editingComplete,
    chapterCache,
    activeEditionId,
    updateMetadata,
    setInitialSourceUrl,
    updateSelectedChapterUrls,
    resetBeforeLoad,
    clearChapters,
    applyScrapedBook,
    applyImportedEpub,
    switchToUrlSource,
    applySavedChapter,
    applySavedChapters,
    removeChapter,
    markEditingSaved,
    clearActiveEditionIfMatches,
    applyRestoredEdition,
  };
}
