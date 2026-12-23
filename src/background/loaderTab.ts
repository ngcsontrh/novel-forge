const PENDING_RENDER_KEY = "pendingRenderedHtml";

let loaderTabId: number | undefined;

export interface PendingRenderedHtml {
  tabId: number;
  url: string;
  readySelector: string;
}

export class PendingVerificationError extends Error {
  constructor() {
    super(
      "Trang nguồn chưa tải xong sau 45 giây. Tab xác minh vẫn đang mở; hãy hoàn tất xác minh rồi nhấn Tiếp tục.",
    );
    this.name = "PendingVerificationError";
  }
}

export function isPendingVerificationError(
  reason: unknown,
): reason is PendingVerificationError {
  return reason instanceof PendingVerificationError;
}

export async function requireHostPermission(value: string): Promise<void> {
  const url = new URL(value);
  const allowed = await chrome.permissions.contains({
    origins: [`${url.origin}/*`],
  });
  if (!allowed) {
    throw new Error(`Extension chưa được cấp quyền truy cập ${url.origin}.`);
  }
}

export async function navigateLoaderTab(url: string): Promise<number> {
  if (loaderTabId !== undefined) {
    try {
      await chrome.tabs.update(loaderTabId, { url, active: false });
      return loaderTabId;
    } catch {
      loaderTabId = undefined;
    }
  }

  const tab = await chrome.tabs.create({ url, active: false });
  if (tab.id === undefined) {
    throw new Error("Không thể tạo tab nền để tải tài nguyên.");
  }
  loaderTabId = tab.id;
  return tab.id;
}

export async function getLoaderTab(): Promise<chrome.tabs.Tab | undefined> {
  if (loaderTabId === undefined) return undefined;
  try {
    return await chrome.tabs.get(loaderTabId);
  } catch {
    loaderTabId = undefined;
    return undefined;
  }
}

export function setLoaderTabId(tabId: number | undefined): void {
  loaderTabId = tabId;
}

export async function releaseLoaderTab(): Promise<void> {
  const pending = await loadPendingRenderedHtml();
  if (pending) {
    loaderTabId = pending.tabId;
    return;
  }

  const tabId = loaderTabId;
  loaderTabId = undefined;
  if (tabId !== undefined) {
    await chrome.tabs.remove(tabId).catch(() => undefined);
  }
}

export async function keepTabForVerification(
  tabId: number,
  url: string,
  readySelector: string,
): Promise<void> {
  await chrome.storage.session.set({
    [PENDING_RENDER_KEY]: {
      tabId,
      url,
      readySelector,
    } satisfies PendingRenderedHtml,
  });
  await chrome.tabs.update(tabId, { active: true });
}

export async function loadPendingRenderedHtml(): Promise<
  PendingRenderedHtml | undefined
> {
  const stored = await chrome.storage.session.get(PENDING_RENDER_KEY);
  return parsePendingRenderedHtml(stored[PENDING_RENDER_KEY]);
}

export async function clearPendingRenderedHtml(): Promise<void> {
  await chrome.storage.session.remove(PENDING_RENDER_KEY);
}

function parsePendingRenderedHtml(
  value: unknown,
): PendingRenderedHtml | undefined {
  if (!value || typeof value !== "object") return undefined;
  const pending = value as Record<string, unknown>;
  if (
    typeof pending.tabId !== "number" ||
    typeof pending.url !== "string" ||
    typeof pending.readySelector !== "string"
  ) {
    return undefined;
  }
  return {
    tabId: pending.tabId,
    url: pending.url,
    readySelector: pending.readySelector,
  };
}
