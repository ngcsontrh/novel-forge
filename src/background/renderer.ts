import {
  PendingVerificationError,
  clearPendingRenderedHtml,
  keepTabForVerification,
  loadPendingRenderedHtml,
  navigateLoaderTab,
  requireHostPermission,
  setLoaderTabId,
} from "./loaderTab";

const RENDER_TIMEOUT_MS = 45_000;
const RENDER_POLL_MS = 500;

export async function loadRenderedHtml(
  url: string,
  readySelector: string,
): Promise<string> {
  await requireHostPermission(url);
  const tabId = await navigateLoaderTab(url);
  const html = await pollForRenderedHtml(tabId, url, readySelector);
  if (html) return html;

  await keepTabForVerification(tabId, url, readySelector);
  throw new PendingVerificationError();
}

export async function resumeRenderedHtml(): Promise<string> {
  const pending = await loadPendingRenderedHtml();
  if (!pending) {
    throw new Error(
      "Không có bước xác minh nào đang chờ. Hãy đọc lại trang truyện.",
    );
  }

  setLoaderTabId(pending.tabId);
  try {
    await chrome.tabs.get(pending.tabId);
  } catch {
    await clearPendingRenderedHtml();
    setLoaderTabId(undefined);
    throw new Error(
      "Tab xác minh đã bị đóng. Hãy đọc lại trang truyện để mở lại.",
    );
  }

  const html = await pollForRenderedHtml(
    pending.tabId,
    pending.url,
    pending.readySelector,
  );
  if (html) {
    await clearPendingRenderedHtml();
    return html;
  }

  await keepTabForVerification(
    pending.tabId,
    pending.url,
    pending.readySelector,
  );
  throw new PendingVerificationError();
}

export async function loadRenderedImage(url: string): Promise<string> {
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

async function pollForRenderedHtml(
  tabId: number,
  url: string,
  readySelector: string,
): Promise<string | undefined> {
  const deadline = Date.now() + RENDER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const result = await inspectTab(tabId, readySelector).catch(
      () => undefined,
    );
    if (result?.ready && result.html && samePageUrl(result.url, url)) {
      return result.html;
    }
    await wait(RENDER_POLL_MS);
  }
  return undefined;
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

async function inspectImageTab(tabId: number) {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      const image = document.querySelector<HTMLImageElement>("img");
      if (!image?.complete || !image.naturalWidth || !image.naturalHeight) {
        return {};
      }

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

function samePageUrl(actual: string, expected: string): boolean {
  const actualUrl = new URL(actual);
  const expectedUrl = new URL(expected);
  actualUrl.hash = "";
  expectedUrl.hash = "";
  return actualUrl.href === expectedUrl.href;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}
