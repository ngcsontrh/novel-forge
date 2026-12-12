import type { Chapter, EditHistoryEntry, ScrapedBook } from "~/types";

const DATABASE_NAME = "novelforge";
const DATABASE_VERSION = 3;
const CHAPTER_STORE_NAME = "crawled-chapters";
const BOOK_STORE_NAME = "saved-books";
const EDIT_HISTORY_STORE_NAME = "edit-history";
const SOURCE_URL_INDEX = "source-url";

interface StoredChapter {
  id: string;
  sourceUrl: string;
  chapter: Chapter;
}

interface SavedBook {
  sourceUrl: string;
  book: ScrapedBook;
}

let databasePromise: Promise<IDBDatabase> | undefined;

export async function loadSavedBook(
  sourceUrl: string,
): Promise<ScrapedBook | undefined> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(BOOK_STORE_NAME, "readonly");
    const request = transaction.objectStore(BOOK_STORE_NAME).get(sourceUrl);
    let book: ScrapedBook | undefined;

    request.onsuccess = () => {
      book = (request.result as SavedBook | undefined)?.book;
    };
    transaction.oncomplete = () => resolve(book);
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Không đọc được sách đã lưu."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Đọc sách đã lưu bị hủy."));
  });
}

export async function saveBook(
  sourceUrl: string,
  book: ScrapedBook,
): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(BOOK_STORE_NAME, "readwrite");
    const record: SavedBook = { sourceUrl, book };
    transaction.objectStore(BOOK_STORE_NAME).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Không lưu được thông tin sách."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Lưu thông tin sách bị hủy."));
  });
}

export async function loadStoredChapters(
  sourceUrl: string,
): Promise<Chapter[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(CHAPTER_STORE_NAME, "readonly");
    const request = transaction
      .objectStore(CHAPTER_STORE_NAME)
      .index(SOURCE_URL_INDEX)
      .getAll(IDBKeyRange.only(sourceUrl));
    let chapters: Chapter[] = [];

    request.onsuccess = () => {
      chapters = (request.result as StoredChapter[]).map(
        (entry) => entry.chapter,
      );
    };
    transaction.oncomplete = () => resolve(chapters);
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Không đọc được chương đã lưu."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Đọc chương đã lưu bị hủy."));
  });
}

export async function saveStoredChapter(
  sourceUrl: string,
  chapter: Chapter,
): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(CHAPTER_STORE_NAME, "readwrite");
    const record: StoredChapter = {
      id: JSON.stringify([sourceUrl, chapter.url]),
      sourceUrl,
      chapter,
    };

    transaction.objectStore(CHAPTER_STORE_NAME).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Không lưu được chương."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Lưu chương bị hủy."));
  });
}

export async function loadEditHistory(): Promise<EditHistoryEntry[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      EDIT_HISTORY_STORE_NAME,
      "readonly",
    );
    const request = transaction.objectStore(EDIT_HISTORY_STORE_NAME).getAll();
    let entries: EditHistoryEntry[] = [];

    request.onsuccess = () => {
      entries = (request.result as EditHistoryEntry[]).sort(
        (left, right) => right.editedAt - left.editedAt,
      );
    };
    transaction.oncomplete = () => resolve(entries);
    transaction.onerror = () =>
      reject(
        transaction.error ?? new Error("Không đọc được lịch sử biên tập."),
      );
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Đọc lịch sử biên tập bị hủy."));
  });
}

export async function saveEditHistory(entry: EditHistoryEntry): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      EDIT_HISTORY_STORE_NAME,
      "readwrite",
    );
    transaction.objectStore(EDIT_HISTORY_STORE_NAME).put(entry);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Không lưu được bản biên tập."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Lưu bản biên tập bị hủy."));
  });
}

export async function deleteEditHistory(id: string): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      EDIT_HISTORY_STORE_NAME,
      "readwrite",
    );
    transaction.objectStore(EDIT_HISTORY_STORE_NAME).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Không xóa được bản biên tập."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Xóa bản biên tập bị hủy."));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(CHAPTER_STORE_NAME)) {
        const chapters = database.createObjectStore(CHAPTER_STORE_NAME, {
          keyPath: "id",
        });
        chapters.createIndex(SOURCE_URL_INDEX, "sourceUrl");
      }
      if (!database.objectStoreNames.contains(BOOK_STORE_NAME)) {
        database.createObjectStore(BOOK_STORE_NAME, { keyPath: "sourceUrl" });
      }
      if (!database.objectStoreNames.contains(EDIT_HISTORY_STORE_NAME)) {
        database.createObjectStore(EDIT_HISTORY_STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () =>
      reject(request.error ?? new Error("Không mở được IndexedDB."));
    request.onblocked = () =>
      reject(new Error("IndexedDB đang bị chặn bởi một tab khác."));
  });

  return databasePromise;
}
