import { cleanBookUrl, isSupportedBookUrl } from "~/config";

const RENDER_TIMEOUT_MS = 45_000;
const RENDER_POLL_MS = 500;
const PENDING_RENDER_KEY = "pendingRenderedHtml";
let loaderTabId: number | undefined;

interface PendingRenderedHtml {
  tabId: number;
  url: string;
  readySelector: string;
}

chrome.action.onClicked.addListener(async (tab) => {
  const sourceUrl =
    tab.url && isSupportedBookUrl(tab.url) ? cleanBookUrl(tab.url) : "";
  const pageUrl = new URL(chrome.runtime.getURL("index.html"));
  if (sourceUrl) pageUrl.searchParams.set("source", sourceUrl);
  await chrome.tabs.create({ url: pageUrl.href });
});

chrome.runtime.onMessage.addListener(
  (message: unknown, _sender, sendResponse) => {
    if (isRenderedHtmlRequest(message)) {
      void loadRenderedHtml(message.url, message.readySelector)
        .then((html) => sendResponse({ html }))
        .catch((reason: unknown) =>
          sendResponse({
            error: errorMessage(reason),
            pendingVerification: isPendingVerificationError(reason),
          }),
        );
      return true;
    }

    if (isResumeRenderedHtmlRequest(message)) {
      void resumeRenderedHtml()
        .then((html) => sendResponse({ html }))
        .catch((reason: unknown) =>
          sendResponse({
            error: errorMessage(reason),
            pendingVerification: isPendingVerificationError(reason),
          }),
        );
      return true;
    }

    if (isRenderedImageRequest(message)) {
      void loadRenderedImage(message.url)
        .then((dataUrl) => sendResponse({ dataUrl }))
        .catch((reason: unknown) =>
          sendResponse({ error: errorMessage(reason) }),
        );
      return true;
    }

    if (isReleaseResourceLoaderRequest(message)) {
      void releaseLoaderTab().then(() => sendResponse({}));
      return true;
    }
  },
);

function isRenderedHtmlRequest(message: unknown): message is {
  type: "load-rendered-html";
  url: string;
  readySelector: string;
} {
  if (!message || typeof message !== "object") return false;
  const value = message as Record<string, unknown>;
  if (
    value.type !== "load-rendered-html" ||
    typeof value.url !== "string" ||
    typeof value.readySelector !== "string"
  )
    return false;

  try {
    const url = new URL(value.url);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

function isRenderedImageRequest(
  message: unknown,
): message is { type: "load-rendered-image"; url: string } {
  if (!message || typeof message !== "object") return false;
  const value = message as Record<string, unknown>;
  if (value.type !== "load-rendered-image" || typeof value.url !== "string")
    return false;

  try {
    const url = new URL(value.url);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

function isResumeRenderedHtmlRequest(message: unknown) {
  return Boolean(
    message &&
    typeof message === "object" &&
    (message as Record<string, unknown>).type === "resume-rendered-html",
  );
}

function isReleaseResourceLoaderRequest(message: unknown) {
  return Boolean(
    message &&
    typeof message === "object" &&
    (message as Record<string, unknown>).type === "release-resource-loader",
  );
}

async function loadRenderedHtml(url: string, readySelector: string) {
  await requireHostPermission(url);
  const tabId = await navigateLoaderTab(url);
  const deadline = Date.now() + RENDER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const result = await inspectTab(tabId, readySelector).catch(
      () => undefined,
    );
    if (result?.ready && result.html && samePageUrl(result.url, url))
      return result.html;
    await wait(RENDER_POLL_MS);
  }
  await keepTabForVerification(tabId, url, readySelector);
  throw new PendingVerificationError();
}

async function resumeRenderedHtml() {
  const stored = await chrome.storage.session.get(PENDING_RENDER_KEY);
  const pending = parsePendingRenderedHtml(stored[PENDING_RENDER_KEY]);
  if (!pending)
    throw new Error(
      "Không có bước xác minh nào đang chờ. Hãy đọc lại trang truyện.",
    );

  loaderTabId = pending.tabId;
  try {
    await chrome.tabs.get(pending.tabId);
  } catch {
    await clearPendingRenderedHtml();
    loaderTabId = undefined;
    throw new Error(
      "Tab xác minh đã bị đóng. Hãy đọc lại trang truyện để mở lại.",
    );
  }

  const deadline = Date.now() + RENDER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const result = await inspectTab(pending.tabId, pending.readySelector).catch(
      () => undefined,
    );
    if (result?.ready && result.html && samePageUrl(result.url, pending.url)) {
      await clearPendingRenderedHtml();
      return result.html;
    }
    await wait(RENDER_POLL_MS);
  }

  await keepTabForVerification(
    pending.tabId,
    pending.url,
    pending.readySelector,
  );
  throw new PendingVerificationError();
}

async function loadRenderedImage(url: string) {
  await requireHostPermission(url);
  const tabId = await navigateLoaderTab(url);
  const deadline = Date.now() + RENDER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const result = await inspectImageTab(tabId).catch(() => undefined);
    if (result?.dataUrl && samePageUrl(result.url, url)) return result.dataUrl;
    await wait(RENDER_POLL_MS);
  }
  throw new Error("Không tải được ảnh nguồn sau 45 giây.");
}

async function requireHostPermission(value: string) {
  const url = new URL(value);
  const allowed = await chrome.permissions.contains({
    origins: [`${url.origin}/*`],
  });
  if (!allowed) {
    throw new Error(`Extension chưa được cấp quyền truy cập ${url.origin}.`);
  }
}

async function navigateLoaderTab(url: string) {
  if (loaderTabId !== undefined) {
    try {
      await chrome.tabs.update(loaderTabId, { url, active: false });
      return loaderTabId;
    } catch {
      loaderTabId = undefined;
    }
  }

  const tab = await chrome.tabs.create({ url, active: false });
  if (tab.id === undefined)
    throw new Error("Không thể tạo tab nền để tải tài nguyên.");
  loaderTabId = tab.id;
  return tab.id;
}

async function releaseLoaderTab() {
  const stored = await chrome.storage.session.get(PENDING_RENDER_KEY);
  const pending = parsePendingRenderedHtml(stored[PENDING_RENDER_KEY]);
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

async function keepTabForVerification(
  tabId: number,
  url: string,
  readySelector: string,
) {
  await chrome.storage.session.set({
    [PENDING_RENDER_KEY]: {
      tabId,
      url,
      readySelector,
    } satisfies PendingRenderedHtml,
  });
  await chrome.tabs.update(tabId, { active: true });
}

async function clearPendingRenderedHtml() {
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
  )
    return undefined;
  return {
    tabId: pending.tabId,
    url: pending.url,
    readySelector: pending.readySelector,
  };
}

class PendingVerificationError extends Error {
  constructor() {
    super(
      "Trang nguồn chưa tải xong sau 45 giây. Tab xác minh vẫn đang mở; hãy hoàn tất xác minh rồi nhấn Tiếp tục.",
    );
    this.name = "PendingVerificationError";
  }
}

function isPendingVerificationError(
  reason: unknown,
): reason is PendingVerificationError {
  return reason instanceof PendingVerificationError;
}

async function inspectTab(tabId: number, readySelector: string) {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: (selector: string) => ({
      ready: Boolean(document.querySelector(selector)),
      html: document.documentElement?.outerHTML ?? "",
      url: location.href,
    }),
    args: [readySelector],
  });
  return results[0]?.result;
}

function samePageUrl(actual: string, expected: string) {
  const actualUrl = new URL(actual);
  const expectedUrl = new URL(expected);
  actualUrl.hash = "";
  expectedUrl.hash = "";
  return actualUrl.href === expectedUrl.href;
}

async function inspectImageTab(tabId: number) {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      const image = document.querySelector<HTMLImageElement>("img");
      if (!image?.complete || !image.naturalWidth || !image.naturalHeight)
        return {};

      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) return {};
      context.drawImage(image, 0, 0);
      return {
        dataUrl: canvas.toDataURL("image/jpeg", 0.92),
        url: location.href,
      };
    },
  });
  return results[0]?.result;
}

function errorMessage(reason: unknown) {
  return reason instanceof Error
    ? reason.message
    : "Không thể tải tài nguyên qua tab nền.";
}

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}
