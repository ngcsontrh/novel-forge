import { cleanBookUrl, isSupportedBookUrl } from "~/config";
import {
  isPendingVerificationError,
  releaseLoaderTab,
} from "~/background/loaderTab";
import {
  isReleaseResourceLoaderRequest,
  isRenderedHtmlRequest,
  isRenderedImageRequest,
  isResumeRenderedHtmlRequest,
} from "~/background/messages";
import {
  loadRenderedHtml,
  loadRenderedImage,
  resumeRenderedHtml,
} from "~/background/renderer";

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
      void loadRenderedImage(message.url, message.refererUrl)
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

function errorMessage(reason: unknown): string {
  return reason instanceof Error
    ? reason.message
    : "Không thể tải tài nguyên qua tab nền.";
}
