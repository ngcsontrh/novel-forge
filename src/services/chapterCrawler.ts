import type { SiteAdapter } from "~/sites";
import type { Chapter, ChapterLink } from "~/types";

type ProgressCallback = (
  completed: number,
  total: number,
  chapter: ChapterLink,
) => void;
type ChapterCompleteCallback = (chapter: Chapter) => void | Promise<void>;

export function getChapterDelayMs(
  delayMs: number,
  randomDelayMs: number,
  random = Math.random,
) {
  const maxRandomDelay = Math.max(0, randomDelayMs);
  return delayMs + Math.floor(random() * (maxRandomDelay + 1));
}

export async function crawlChapters(
  site: SiteAdapter,
  chapters: ChapterLink[],
  delayMs: number,
  onProgress: ProgressCallback,
  randomDelayMs = 0,
  onChapterComplete?: ChapterCompleteCallback,
): Promise<Chapter[]> {
  const crawled: Chapter[] = [];
  for (let index = 0; index < chapters.length; index += 1) {
    const chapter = chapters[index];
    onProgress(index, chapters.length, chapter);
    const result = await site.readChapter(chapter);
    crawled.push(result);
    await onChapterComplete?.(result);

    if (index < chapters.length - 1) {
      const chapterDelay = getChapterDelayMs(delayMs, randomDelayMs);
      if (chapterDelay > 0) await wait(chapterDelay);
    }
  }
  return crawled;
}

function wait(milliseconds: number) {
  return new Promise<void>((resolve) =>
    window.setTimeout(resolve, milliseconds),
  );
}
