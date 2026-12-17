import type { EditHistoryEntry } from "~/types";
import { EDIT_HISTORY_STORE_NAME, runStoreTransaction } from "./database";

export function loadEditHistory(): Promise<EditHistoryEntry[]> {
  return runStoreTransaction(
    EDIT_HISTORY_STORE_NAME,
    "readonly",
    {
      error: "Không đọc được lịch sử biên tập.",
      abort: "Đọc lịch sử biên tập bị hủy.",
    },
    (store) => store.getAll(),
    (request) =>
      (request.result as EditHistoryEntry[]).sort(
        (left, right) => right.editedAt - left.editedAt,
      ),
  );
}

export function saveEditHistory(entry: EditHistoryEntry): Promise<void> {
  return runStoreTransaction(
    EDIT_HISTORY_STORE_NAME,
    "readwrite",
    {
      error: "Không lưu được bản biên tập.",
      abort: "Lưu bản biên tập bị hủy.",
    },
    (store) => {
      store.put(entry);
    },
  );
}

export function deleteEditHistory(id: string): Promise<void> {
  return runStoreTransaction(
    EDIT_HISTORY_STORE_NAME,
    "readwrite",
    {
      error: "Không xóa được bản biên tập.",
      abort: "Xóa bản biên tập bị hủy.",
    },
    (store) => {
      store.delete(id);
    },
  );
}
