const DATABASE_NAME = "novelforge";
const DATABASE_VERSION = 3;

export const CHAPTER_STORE_NAME = "crawled-chapters";
export const BOOK_STORE_NAME = "saved-books";
export const EDIT_HISTORY_STORE_NAME = "edit-history";
export const SOURCE_URL_INDEX = "source-url";

let databasePromise: Promise<IDBDatabase> | undefined;

export function openDatabase(): Promise<IDBDatabase> {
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
      database.onversionchange = () => {
        database.close();
        databasePromise = undefined;
      };
      resolve(database);
    };
    request.onerror = () => {
      databasePromise = undefined;
      reject(request.error ?? new Error("Không mở được IndexedDB."));
    };
    request.onblocked = () => {
      databasePromise = undefined;
      reject(new Error("IndexedDB đang bị chặn bởi một tab khác."));
    };
  });

  return databasePromise;
}

export async function runStoreTransaction<T>(
  storeName: string,
  mode: IDBTransactionMode,
  messages: { error: string; abort: string },
  operation: (store: IDBObjectStore) => IDBRequest | void,
  extractResult?: (request: IDBRequest) => T,
): Promise<T> {
  const database = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    const request = operation(store);
    let result: T = undefined as T;

    if (request && extractResult) {
      request.onsuccess = () => {
        result = extractResult(request);
      };
    }

    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () =>
      reject(transaction.error ?? new Error(messages.error));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error(messages.abort));
  });
}
