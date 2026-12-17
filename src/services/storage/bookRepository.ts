import type { ScrapedBook } from "~/types";
import { BOOK_STORE_NAME, runStoreTransaction } from "./database";

interface SavedBookRecord {
  sourceUrl: string;
  book: ScrapedBook;
}

export function loadSavedBook(
  sourceUrl: string,
): Promise<ScrapedBook | undefined> {
  return runStoreTransaction(
    BOOK_STORE_NAME,
    "readonly",
    {
      error: "Không đọc được sách đã lưu.",
      abort: "Đọc sách đã lưu bị hủy.",
    },
    (store) => store.get(sourceUrl),
    (request) => (request.result as SavedBookRecord | undefined)?.book,
  );
}

export function saveBook(sourceUrl: string, book: ScrapedBook): Promise<void> {
  const record: SavedBookRecord = { sourceUrl, book };
  return runStoreTransaction(
    BOOK_STORE_NAME,
    "readwrite",
    {
      error: "Không lưu được thông tin sách.",
      abort: "Lưu thông tin sách bị hủy.",
    },
    (store) => {
      store.put(record);
    },
  );
}
