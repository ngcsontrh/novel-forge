import { absoluteUrl, parseHtml, text } from "~/sites/document";
import { loadRenderedHtml, loadRenderedImage } from "~/services/resourceLoader";
import {
  isTruyenFullBookUrl,
  normalizeTruyenFullBookUrl,
  truyenFullCatalogPageUrl,
  TRUYENFULL_BOOK_URL_HINT,
} from "~/sites/truyenfull/url";
import type { ChapterLink, ScrapedBook } from "~/types";

const BOOK_READY_SELECTOR = "#truyen";
const CATALOG_READY_SELECTOR = "#list-chapter";
const VOLUME_TITLE = "Tất cả chương";
const CATALOG_CRAWL_DELAY_MS = 2500;

export async function readTruyenFullBook(
  sourceUrl: string,
): Promise<ScrapedBook> {
  if (!isTruyenFullBookUrl(sourceUrl))
    throw new Error(TRUYENFULL_BOOK_URL_HINT);

  const url = normalizeTruyenFullBookUrl(sourceUrl);
  const bookDocument = parseHtml(
    await loadRenderedHtml(url, BOOK_READY_SELECTOR),
  );
  const title = text(bookDocument, ["h3.title", 'meta[property="og:title"]']);
  if (!title) throw new Error("Không nhận diện được tên truyện từ TruyenFull.");

  const remoteCoverUrl = readTruyenFullCoverUrl(bookDocument, url);
  const coverUrl = remoteCoverUrl
    ? await loadRenderedImage(remoteCoverUrl, url).catch(() => undefined)
    : undefined;

  const firstPageDocument = parseHtml(
    await loadRenderedHtml(
      truyenFullCatalogPageUrl(url, 1),
      CATALOG_READY_SELECTOR,
    ),
  );
  const lastPage = readLastCatalogPage(firstPageDocument);
  const documents = [firstPageDocument];

  for (let page = 2; page <= lastPage; page += 1) {
    await wait(CATALOG_CRAWL_DELAY_MS);
    documents.push(
      parseHtml(
        await loadRenderedHtml(
          truyenFullCatalogPageUrl(url, page),
          CATALOG_READY_SELECTOR,
        ),
      ),
    );
  }

  const chapters = documents.flatMap((document) =>
    readChapterLinks(document, url),
  );
  if (!chapters.length)
    throw new Error("Không đọc được mục lục chương từ TruyenFull.");

  return {
    metadata: {
      sourceUrl: url,
      title,
      author: readAuthor(bookDocument),
      description: readDescription(bookDocument),
      tags: readTags(bookDocument),
      delayMs: CATALOG_CRAWL_DELAY_MS,
      randomDelayMs: 0,
      coverUrl,
    },
    chapters,
  };
}

export function readTruyenFullCoverUrl(
  document: Document,
  bookUrl: string,
): string | undefined {
  const cover = document.querySelector<HTMLImageElement>(
    ".books .book img, .book img",
  );
  const rawCoverUrl =
    cover?.getAttribute("src")?.trim() ||
    cover?.getAttribute("data-src")?.trim() ||
    document
      .querySelector<HTMLMetaElement>('meta[property="og:image"]')
      ?.getAttribute("content")
      ?.trim();
  return absoluteUrl(rawCoverUrl, bookUrl);
}

export function readChapterLinks(
  document: Document,
  bookUrl: string,
): ChapterLink[] {
  const bookPath = new URL(bookUrl).pathname;
  const chapters = new Map<string, ChapterLink>();

  document
    .querySelectorAll<HTMLAnchorElement>("#list-chapter a[href]")
    .forEach((anchor) => {
      const chapterUrl = absoluteUrl(anchor.getAttribute("href"), bookUrl);
      const title = anchor.textContent?.replace(/\s+/g, " ").trim();
      if (!chapterUrl || !title) return;

      const parsed = new URL(chapterUrl);
      if (parsed.protocol !== "https:" || parsed.hostname !== "truyenfull.live")
        return;
      if (!parsed.pathname.startsWith(bookPath) || parsed.pathname === bookPath)
        return;
      parsed.search = "";
      parsed.hash = "";

      const slug = parsed.pathname.slice(bookPath.length).replace(/\/$/, "");
      if (
        !slug ||
        slug.includes("/") ||
        !/^quyen-.+-chuong-|^chuong-/.test(slug)
      )
        return;

      chapters.set(parsed.href, {
        title,
        url: parsed.href,
        volumeTitle: VOLUME_TITLE,
      });
    });

  return [...chapters.values()];
}

export function readLastCatalogPage(document: Document) {
  let lastPage = 1;
  document
    .querySelectorAll<HTMLAnchorElement>('a[href*="/trang-"]')
    .forEach((anchor) => {
      const href = anchor.getAttribute("href") ?? "";
      if (!href.includes("#list-chapter")) return;
      const match = /\/trang-(\d+)\/#list-chapter/.exec(href);
      if (match) lastPage = Math.max(lastPage, Number(match[1]));
    });
  return lastPage;
}

function readAuthor(document: Document) {
  return text(document, [
    ".info div:has(h3):has(a) a",
    '.info a[href*="/tac-gia/"]',
  ]);
}

function readDescription(document: Document) {
  const description = text(document, [
    ".desc-text-full",
    ".desc-text",
    ".story-summary",
  ]);
  if (description) return description;
  return (
    document
      .querySelector<HTMLMetaElement>('meta[property="og:description"]')
      ?.content.trim() ?? ""
  );
}

function readTags(document: Document) {
  return [
    ...document.querySelectorAll<HTMLAnchorElement>(
      '.info a[href*="/the-loai/"]',
    ),
  ]
    .map((anchor) => anchor.textContent?.replace(/\s+/g, " ").trim() ?? "")
    .filter((tag, index, tags) => Boolean(tag) && tags.indexOf(tag) === index)
    .join(", ");
}

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}
