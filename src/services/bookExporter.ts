import { buildEpub, safeFilename } from "~/epub";
import { buildTextArchive, safeZipFilename } from "~/export/textArchive";
import { saveBlob } from "~/services/browser";
import type { BookMetadata, Chapter } from "~/types";

export type ExportFormat = "epub" | "zip";

export async function exportBook(
  format: ExportFormat,
  metadata: BookMetadata,
  chapters: Chapter[],
): Promise<void> {
  const blob =
    format === "epub"
      ? await buildEpub(metadata, chapters)
      : await buildTextArchive(chapters);
  const filename =
    format === "epub"
      ? safeFilename(metadata.title)
      : safeZipFilename(metadata.title);

  await saveBlob(blob, filename);
}
