import { readEpub } from "~/epub";
import { rememberBookUrl } from "~/services/browser";
import { loadSavedBook, saveBook } from "~/services/storage";
import { requireSiteForBookUrl } from "~/sites";
import type { BookMetadata, Chapter, ChapterLink, ScrapedBook } from "~/types";

export interface ImportedEpubBook {
  metadata: BookMetadata;
  chapters: ChapterLink[];
  chapterMap: Map<string, Chapter>;
}

export async function inspectBookFromUrl(
  sourceUrl: string,
  refreshFromSource = false,
): Promise<ScrapedBook> {
  const site = requireSiteForBookUrl(sourceUrl.trim());
  const normalizedUrl = site.normalizeBookUrl(sourceUrl.trim());
  const savedBook = await loadSavedBook(normalizedUrl);
  const book =
    savedBook && !refreshFromSource
      ? savedBook
      : await site.readBook(normalizedUrl);

  if (!book.chapters.length) {
    throw new Error("Không tìm thấy chương nào trên trang truyện.");
  }

  if (!savedBook || refreshFromSource) {
    await saveBook(normalizedUrl, book);
  }
  await rememberBookUrl(book.metadata.sourceUrl);

  return book;
}

export async function importBookFromEpub(
  file: File,
): Promise<ImportedEpubBook> {
  const imported = await readEpub(file, file.name.replace(/\.epub$/i, ""));
  return {
    metadata: imported.metadata,
    chapters: imported.chapters.map(({ title, url, volumeTitle }) => ({
      title,
      url,
      volumeTitle,
    })),
    chapterMap: new Map(
      imported.chapters.map((chapter) => [chapter.url, chapter]),
    ),
  };
}
