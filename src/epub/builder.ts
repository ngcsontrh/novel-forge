import JSZip from "jszip";
import { type EpubOptions, normalizeEpubOptions } from "~/epub/config";
import { type CoverAsset, fetchCover } from "~/epub/cover";
import {
  chapterDocument,
  CONTAINER_DOCUMENT,
  navigationDocument,
  packageDocument,
} from "~/epub/documents";
import { safeFilename, safePartFilename } from "~/epub/filename";
import { createBookStructure } from "~/epub/model";
import { formatPartNumber, splitChaptersIntoParts } from "~/epub/split";
import { getTranslations } from "~/i18n";
import type { BookMetadata, Chapter } from "~/types";

export interface BuiltEpubPart {
  blob: Blob;
  filename: string;
  partNumber: number;
  totalParts: number;
  chapterCount: number;
}

export async function buildEpub(
  metadata: BookMetadata,
  chapters: Chapter[],
  options?: Partial<EpubOptions>,
) {
  const config = normalizeEpubOptions(options);
  const cover = await fetchCover(metadata, config);
  return buildEpubWithCover(metadata, chapters, config, cover);
}

export async function* iterEpubParts(
  metadata: BookMetadata,
  chapters: Chapter[],
  options?: Partial<EpubOptions>,
  onProgress?: (partNumber: number, totalParts: number) => void,
): AsyncGenerator<BuiltEpubPart> {
  const config = normalizeEpubOptions(options);
  const parts = splitChaptersIntoParts(chapters, config);
  if (parts.length === 0) return;

  const cover = await fetchCover(metadata, config);
  const totalParts = parts.length;
  const totalLabel = formatPartNumber(totalParts, totalParts);
  const { partTitle } = getTranslations(config.language).epub;

  for (let index = 0; index < totalParts; index += 1) {
    const partNumber = index + 1;
    const partChapters = parts[index];
    onProgress?.(partNumber, totalParts);

    const partMetadata =
      totalParts > 1
        ? {
            ...metadata,
            title: partTitle(
              metadata.title,
              formatPartNumber(partNumber, totalParts),
              totalLabel,
            ),
          }
        : metadata;

    const blob = await buildEpubWithCover(
      partMetadata,
      partChapters,
      config,
      cover,
    );
    const filename =
      totalParts > 1
        ? safePartFilename(metadata.title, partNumber, totalParts)
        : safeFilename(metadata.title);

    yield {
      blob,
      filename,
      partNumber,
      totalParts,
      chapterCount: partChapters.length,
    };
  }
}

export async function buildEpubParts(
  metadata: BookMetadata,
  chapters: Chapter[],
  options?: Partial<EpubOptions>,
  onProgress?: (partNumber: number, totalParts: number) => void,
): Promise<BuiltEpubPart[]> {
  const built: BuiltEpubPart[] = [];
  for await (const part of iterEpubParts(
    metadata,
    chapters,
    options,
    onProgress,
  )) {
    built.push(part);
  }
  return built;
}

async function buildEpubWithCover(
  metadata: BookMetadata,
  chapters: Chapter[],
  config: EpubOptions,
  cover: CoverAsset | undefined,
) {
  const zip = new JSZip();
  const { chapterItems, volumes } = createBookStructure(chapters);

  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file("META-INF/container.xml", CONTAINER_DOCUMENT);
  zip.file(
    "OEBPS/content.opf",
    packageDocument(metadata, chapterItems, cover, config.language),
  );
  zip.file("OEBPS/nav.xhtml", navigationDocument(volumes, config.language));

  if (cover) {
    zip.file(`OEBPS/cover.${cover.extension}`, cover.data, {
      compression: cover.type === "image/jpeg" ? "STORE" : "DEFLATE",
    });
  }
  chapterItems.forEach((chapter) => {
    zip.file(
      `OEBPS/${chapter.file}`,
      chapterDocument(chapter, config.language),
    );
  });

  return zip.generateAsync({
    type: "blob",
    mimeType: "application/epub+zip",
    compression: "DEFLATE",
    compressionOptions: { level: config.compressionLevel },
  });
}
