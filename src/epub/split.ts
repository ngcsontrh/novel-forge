import type { EpubOptions } from "~/epub/config";
import type { Chapter } from "~/types";

export type EpubSplitOptions = Pick<
  EpubOptions,
  "splitMode" | "chaptersPerPart" | "partCount"
>;

export function splitChaptersIntoParts(
  chapters: Chapter[],
  options: EpubSplitOptions,
): Chapter[][] {
  if (chapters.length === 0) return [];
  if (options.splitMode === "none") return [chapters];

  if (options.splitMode === "chapters") {
    const chunkSize = Math.max(1, options.chaptersPerPart);
    const parts: Chapter[][] = [];
    for (let index = 0; index < chapters.length; index += chunkSize) {
      parts.push(chapters.slice(index, index + chunkSize));
    }
    return parts;
  }

  const count = Math.min(Math.max(1, options.partCount), chapters.length);
  const baseSize = Math.floor(chapters.length / count);
  const remainder = chapters.length % count;
  const parts: Chapter[][] = [];
  let offset = 0;

  for (let index = 0; index < count; index += 1) {
    const size = baseSize + (index < remainder ? 1 : 0);
    parts.push(chapters.slice(offset, offset + size));
    offset += size;
  }

  return parts;
}

export function estimateEpubPartCount(
  totalChapters: number,
  options: EpubSplitOptions,
): number {
  if (totalChapters <= 0) return 0;
  if (options.splitMode === "none") return 1;
  if (options.splitMode === "chapters") {
    return Math.ceil(totalChapters / Math.max(1, options.chaptersPerPart));
  }
  return Math.min(Math.max(1, options.partCount), totalChapters);
}

export function formatPartNumber(
  partNumber: number,
  totalParts: number,
): string {
  const width = Math.max(2, String(totalParts).length);
  return String(partNumber).padStart(width, "0");
}
