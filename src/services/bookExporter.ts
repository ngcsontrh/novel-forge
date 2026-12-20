import { type EpubOptions, iterEpubParts } from "~/epub";
import { buildTextArchive, safeZipFilename } from "~/export/textArchive";
import { saveBlob } from "~/services/browser";
import type { BookMetadata, Chapter } from "~/types";

export type ExportFormat = "epub" | "zip";

export interface ExportBookResult {
  fileCount: number;
}

export async function exportBook(
  format: ExportFormat,
  metadata: BookMetadata,
  chapters: Chapter[],
  epubOptions?: Partial<EpubOptions>,
  onProgress?: (partNumber: number, totalParts: number) => void,
): Promise<ExportBookResult> {
  if (format === "zip") {
    const blob = await buildTextArchive(chapters);
    await saveBlob(blob, safeZipFilename(metadata.title));
    return { fileCount: 1 };
  }

  let fileCount = 0;
  for await (const part of iterEpubParts(
    metadata,
    chapters,
    epubOptions,
    onProgress,
  )) {
    await saveBlob(part.blob, part.filename, {
      saveAs: part.totalParts === 1,
    });
    fileCount = part.totalParts;
  }
  return { fileCount };
}
