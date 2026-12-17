import { crawlChapters } from "~/services/chapterCrawler";
import { loadStoredChapters, saveStoredChapter } from "~/services/storage";
import { requireSiteForBookUrl } from "~/sites";
import type { Chapter, ChapterLink } from "~/types";

export interface FetchChapterOptions {
  sourceUrl: string;
  chapterLink: ChapterLink;
  usingImportedEpub: boolean;
  delayMs: number;
  randomDelayMs: number;
  cache: Map<string, Chapter>;
  onProgress?: (message: string) => void;
}

export async function fetchChapterContent({
  sourceUrl,
  chapterLink,
  usingImportedEpub,
  delayMs,
  randomDelayMs,
  cache,
  onProgress,
}: FetchChapterOptions): Promise<Chapter> {
  const cachedChapter = cache.get(chapterLink.url);
  if (cachedChapter) return cachedChapter;

  if (usingImportedEpub) {
    throw new Error("Không tìm thấy nội dung chương trong EPUB.");
  }

  const storedChapters = await loadStoredChapters(sourceUrl);
  const storedChapter = storedChapters.find(
    (chapter) => chapter.url === chapterLink.url,
  );
  if (storedChapter) {
    cache.set(storedChapter.url, storedChapter);
    return storedChapter;
  }

  const [chapter] = await crawlChapters(
    requireSiteForBookUrl(sourceUrl),
    [chapterLink],
    delayMs,
    () => onProgress?.(`Đang tải nội dung: ${chapterLink.title}`),
    randomDelayMs,
  );
  await saveStoredChapter(sourceUrl, chapter);
  cache.set(chapter.url, chapter);
  return chapter;
}

export interface CollectSelectedChaptersOptions {
  sourceUrl: string;
  selectedChapters: ChapterLink[];
  usingImportedEpub: boolean;
  delayMs: number;
  randomDelayMs: number;
  cache: Map<string, Chapter>;
  onProgress: (completed: number, total: number, chapter: ChapterLink) => void;
}

export async function collectSelectedChapters({
  sourceUrl,
  selectedChapters,
  usingImportedEpub,
  delayMs,
  randomDelayMs,
  cache,
  onProgress,
}: CollectSelectedChaptersOptions): Promise<Chapter[]> {
  if (usingImportedEpub) {
    const imported = selectedChapters
      .map((chapter) => cache.get(chapter.url))
      .filter((chapter): chapter is Chapter => Boolean(chapter));
    if (imported.length !== selectedChapters.length) {
      throw new Error("Không tìm thấy nội dung của một số chương trong EPUB.");
    }
    return imported;
  }

  const storedChapters = await loadStoredChapters(sourceUrl);
  const downloaded = new Map(
    storedChapters.map((chapter) => [chapter.url, chapter]),
  );
  storedChapters.forEach((chapter) => cache.set(chapter.url, chapter));

  const storedCount = selectedChapters.filter((chapter) =>
    downloaded.has(chapter.url),
  ).length;
  const chaptersToCrawl = selectedChapters.filter(
    (chapter) => !downloaded.has(chapter.url),
  );

  await crawlChapters(
    requireSiteForBookUrl(sourceUrl),
    chaptersToCrawl,
    delayMs,
    (completed, _total, chapter) => {
      onProgress(storedCount + completed + 1, selectedChapters.length, chapter);
    },
    randomDelayMs,
    async (chapter) => {
      downloaded.set(chapter.url, chapter);
      cache.set(chapter.url, chapter);
      await saveStoredChapter(sourceUrl, chapter);
    },
  );

  const chaptersWithContent = selectedChapters
    .map((chapter) => downloaded.get(chapter.url))
    .filter((chapter): chapter is Chapter => Boolean(chapter));
  if (chaptersWithContent.length !== selectedChapters.length) {
    throw new Error(
      "Một số chương chưa tải xong; hãy tiếp tục tải để thử lại.",
    );
  }

  return chaptersWithContent;
}
