import JSZip from "jszip";
import type { BookMetadata, Chapter } from "~/types";
import { type EpubOptions, normalizeEpubOptions } from "~/epub/config";
import { fetchCover } from "~/epub/cover";
import {
  chapterDocument,
  CONTAINER_DOCUMENT,
  navigationDocument,
  packageDocument,
} from "~/epub/documents";
import { createBookStructure } from "~/epub/model";

export async function buildEpub(
  metadata: BookMetadata,
  chapters: Chapter[],
  options?: Partial<EpubOptions>,
) {
  const config = normalizeEpubOptions(options);
  const zip = new JSZip();
  const cover = await fetchCover(metadata, config);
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
