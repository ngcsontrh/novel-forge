export interface RenderedHtmlRequest {
  type: "load-rendered-html";
  url: string;
  readySelector: string;
}

export interface RenderedImageRequest {
  type: "load-rendered-image";
  url: string;
  refererUrl?: string;
}

export interface ResumeRenderedHtmlRequest {
  type: "resume-rendered-html";
}

export interface ReleaseResourceLoaderRequest {
  type: "release-resource-loader";
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function isRenderedHtmlRequest(
  message: unknown,
): message is RenderedHtmlRequest {
  if (!message || typeof message !== "object") return false;
  const value = message as Record<string, unknown>;
  return (
    value.type === "load-rendered-html" &&
    typeof value.url === "string" &&
    typeof value.readySelector === "string" &&
    isHttpsUrl(value.url)
  );
}

export function isRenderedImageRequest(
  message: unknown,
): message is RenderedImageRequest {
  if (!message || typeof message !== "object") return false;
  const value = message as Record<string, unknown>;
  const hasValidReferer =
    value.refererUrl === undefined ||
    (typeof value.refererUrl === "string" && isHttpsUrl(value.refererUrl));
  return (
    value.type === "load-rendered-image" &&
    typeof value.url === "string" &&
    isHttpsUrl(value.url) &&
    hasValidReferer
  );
}

export function isResumeRenderedHtmlRequest(
  message: unknown,
): message is ResumeRenderedHtmlRequest {
  return Boolean(
    message &&
    typeof message === "object" &&
    (message as Record<string, unknown>).type === "resume-rendered-html",
  );
}

export function isReleaseResourceLoaderRequest(
  message: unknown,
): message is ReleaseResourceLoaderRequest {
  return Boolean(
    message &&
    typeof message === "object" &&
    (message as Record<string, unknown>).type === "release-resource-loader",
  );
}
