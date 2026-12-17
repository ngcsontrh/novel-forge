import { useState } from "react";
import {
  deleteEditHistory,
  loadEditHistory,
  loadStoredChapters,
  saveEditHistory,
} from "~/services/storage";
import type {
  BookMetadata,
  Chapter,
  ChapterLink,
  EditHistoryEntry,
} from "~/types";

export interface SnapshotInput {
  id?: string;
  sourceType: "url" | "epub";
  metadata: BookMetadata;
  chapters: ChapterLink[];
  selectedChapterUrls: Set<string>;
  cachedChapters: Map<string, Chapter>;
  includeStoredChapters?: boolean;
}

export function useEditHistory() {
  const [entries, setEntries] = useState<EditHistoryEntry[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  async function openHistory(): Promise<EditHistoryEntry[]> {
    const loaded = await loadEditHistory();
    setEntries(loaded);
    setIsOpen(true);
    return loaded;
  }

  function closeHistory() {
    setIsOpen(false);
  }

  async function deleteEntry(id: string): Promise<void> {
    await deleteEditHistory(id);
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }

  async function saveSnapshot({
    id,
    sourceType,
    metadata,
    chapters,
    selectedChapterUrls,
    cachedChapters,
    includeStoredChapters = false,
  }: SnapshotInput): Promise<EditHistoryEntry> {
    const activeChapterUrls = new Set(chapters.map((chapter) => chapter.url));
    const chapterContents = new Map<string, Chapter>();
    cachedChapters.forEach((chapter, url) => {
      if (activeChapterUrls.has(url)) chapterContents.set(url, chapter);
    });
    if (
      includeStoredChapters &&
      sourceType === "url" &&
      metadata.sourceUrl.trim()
    ) {
      const stored = await loadStoredChapters(metadata.sourceUrl);
      stored.forEach((chapter) => {
        if (activeChapterUrls.has(chapter.url)) {
          chapterContents.set(chapter.url, chapter);
        }
      });
    }

    const entry: EditHistoryEntry = {
      id: id ?? crypto.randomUUID(),
      editedAt: Date.now(),
      sourceType,
      metadata: { ...metadata },
      chapters: [...chapters],
      selectedChapterUrls: [...selectedChapterUrls],
      chapterContents: [...chapterContents.values()],
    };
    await saveEditHistory(entry);
    setEntries((current) =>
      [entry, ...current.filter((item) => item.id !== entry.id)].sort(
        (left, right) => right.editedAt - left.editedAt,
      ),
    );
    return entry;
  }

  return {
    entries,
    isOpen,
    openHistory,
    closeHistory,
    deleteEntry,
    saveSnapshot,
  };
}
