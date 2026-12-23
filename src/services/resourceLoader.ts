interface RenderedResourceResponse {
  html?: string;
  error?: string;
  pendingVerification?: boolean;
}

export class PendingVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PendingVerificationError";
  }
}

export async function loadRenderedHtml(url: string, readySelector: string) {
  const response = await chrome.runtime.sendMessage<
    { type: "load-rendered-html"; url: string; readySelector: string },
    RenderedResourceResponse
  >({
    type: "load-rendered-html",
    url,
    readySelector,
  });

  if (response.pendingVerification)
    throw new PendingVerificationError(
      response.error ?? "Cần xác minh trang nguồn.",
    );
  if (response.error) throw new Error(response.error);
  if (!response.html)
    throw new Error(`Không đọc được nội dung đã render từ ${url}`);
  return response.html;
}

export async function resumePendingRenderedHtml() {
  const response = await chrome.runtime.sendMessage<
    { type: "resume-rendered-html" },
    RenderedResourceResponse
  >({ type: "resume-rendered-html" });

  if (response.pendingVerification)
    throw new PendingVerificationError(
      response.error ?? "Cần xác minh trang nguồn.",
    );
  if (response.error) throw new Error(response.error);
  if (!response.html) throw new Error("Không đọc được nội dung đã xác minh.");
  return response.html;
}

export async function loadRenderedImage(url: string, refererUrl?: string) {
  const response = await chrome.runtime.sendMessage<
    { type: "load-rendered-image"; url: string; refererUrl?: string },
    { dataUrl?: string; error?: string }
  >({
    type: "load-rendered-image",
    url,
    ...(refererUrl ? { refererUrl } : {}),
  });

  if (response.error) throw new Error(response.error);
  if (!response.dataUrl)
    throw new Error(`Không đọc được ảnh đã render từ ${url}`);
  return response.dataUrl;
}

export async function releaseResourceLoader() {
  await chrome.runtime.sendMessage({ type: "release-resource-loader" });
}
