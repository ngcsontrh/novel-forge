import type { Chapter } from "~/types";
import {
  CHAPTER_STORE_NAME,
  SOURCE_URL_INDEX,
  runStoreTransaction,
} from "./database";

interface StoredChapterRecord {
  id: string;
  sourceUrl: string;
  chapter: Chapter;
}

export function loadStoredChapters(sourceUrl: string): Promise<Chapter[]> {
  return runStoreTransaction(
    CHAPTER_STORE_NAME,
    "readonly",
    {
      error: "Không đọc được chương đã lưu.",
      abort: "Đọc chương đã lưu bị hủy.",
    },
    (store) =>
      store.index(SOURCE_URL_INDEX).getAll(IDBKeyRange.only(sourceUrl)),
    (request) =>
      (request.result as StoredChapterRecord[]).map((entry) => entry.chapter),
  );
}

export function saveStoredChapter(
  sourceUrl: string,
  chapter: Chapter,
): Promise<void> {
  const record: StoredChapterRecord = {
    id: JSON.stringify([sourceUrl, chapter.url]),
    sourceUrl,
    chapter,
  };
  return runStoreTransaction(
    CHAPTER_STORE_NAME,
    "readwrite",
    {
      error: "Không lưu được chương.",
      abort: "Lưu chương bị hủy.",
    },
    (store) => {
      store.put(record);
    },
  );
}
