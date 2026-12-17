export interface BookMetadata {
  sourceUrl: string;
  title: string;
  author: string;
  description: string;
  tags: string;
  delayMs: number;
  randomDelayMs: number;
  coverUrl?: string;
}

export interface ChapterLink {
  title: string;
  url: string;
  volumeTitle: string;
}

export interface Chapter extends ChapterLink {
  content: string;
  originalTitle?: string;
  originalContent?: string;
  translatedBy?: string;
}

export interface ScrapedBook {
  metadata: BookMetadata;
  chapters: ChapterLink[];
}

export interface EditHistoryEntry {
  id: string;
  editedAt: number;
  sourceType: "url" | "epub";
  metadata: BookMetadata;
  chapters: ChapterLink[];
  selectedChapterUrls: string[];
  chapterContents: Chapter[];
}
