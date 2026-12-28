import { firstElement, parseHtml, text } from "~/sites/document";
import { loadRenderedHtml } from "~/services/resourceLoader";
import type { Chapter, ChapterLink } from "~/types";

const CHAPTER_READY_SELECTOR = "#chapter-c";
const ALLOWED_CONTENT_TAGS = new Set([
  "P",
  "BR",
  "HR",
  "H2",
  "H3",
  "H4",
  "STRONG",
  "B",
  "EM",
  "I",
  "BLOCKQUOTE",
  "UL",
  "OL",
  "LI",
]);

export async function readTruyenFullChapter(
  link: ChapterLink,
): Promise<Chapter> {
  const document = parseHtml(
    await loadRenderedHtml(link.url, CHAPTER_READY_SELECTOR),
  );
  return extractTruyenFullChapter(document, link);
}

export function extractTruyenFullChapter(
  document: Document,
  link: ChapterLink,
): Chapter {
  const title =
    text(document, ["h2 a.chapter-title", ".chapter-title", "h1"]) ||
    link.title;
  const content = firstElement(document, ["#chapter-c", ".chapter-c"]);
  if (!content) throw new Error(`Không tìm thấy nội dung: ${link.title}`);

  return { ...link, title, content: cleanContent(content) };
}

export function cleanContent(element: Element) {
  const clone = element.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll(
      [
        "script",
        "style",
        "iframe",
        "form",
        "button",
        "ins",
        "noscript",
        "img",
        "picture",
        "source",
        "svg",
        "canvas",
        "audio",
        "video",
        '[id^="ads-"]',
        '[class*="ads"]',
        '[style*="display:none"]',
        '[style*="display: none"]',
      ].join(","),
    )
    .forEach((node) => node.remove());

  clone.querySelectorAll("*").forEach((node) => {
    if (!ALLOWED_CONTENT_TAGS.has(node.tagName)) {
      node.replaceWith(...node.childNodes);
      return;
    }
    [...node.attributes].forEach((attribute) =>
      node.removeAttribute(attribute.name),
    );
  });

  return clone.innerHTML
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .replace(/<(br|hr)([^>]*?)(?:\s*\/)?>/gi, "<$1/>")
    .trim();
}
