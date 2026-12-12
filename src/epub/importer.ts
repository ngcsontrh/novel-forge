import JSZip from "jszip";
import { DEFAULT_CRAWL_DELAY_MS } from "~/config";
import { htmlToText } from "~/content/plainText";
import type { BookMetadata, Chapter } from "~/types";

const EPUB_MIME_TYPE = "application/epub+zip";

interface ImportedEpub {
  metadata: BookMetadata;
  chapters: Chapter[];
}

interface ManifestItem {
  id: string;
  href: string;
  mediaType: string;
  properties: string;
}

export async function readEpub(
  file: Blob,
  fallbackTitle = "",
): Promise<ImportedEpub> {
  const zip = await JSZip.loadAsync(file);
  const mimetype = await zip.file("mimetype")?.async("string");
  if (mimetype?.trim() !== EPUB_MIME_TYPE) {
    throw new Error("Tệp tải lên không phải EPUB hợp lệ.");
  }

  const container = await zip.file("META-INF/container.xml")?.async("string");
  if (!container) throw new Error("EPUB không có tệp META-INF/container.xml.");

  const packagePaths = [...container.matchAll(/<rootfile\b([^>]*)\/?>/gi)]
    .map(([, attributes]) => readAttribute(attributes, "full-path"))
    .filter((path): path is string => Boolean(path));
  const packagePath = packagePaths.find((path) => zip.file(path));
  if (!packagePath)
    throw new Error("Không tìm thấy tệp nội dung OPF trong EPUB.");

  const packageXml = await zip.file(packagePath)!.async("string");
  if (!/<package(?:\s|>)/i.test(packageXml)) {
    throw new Error("Tệp OPF trong EPUB không hợp lệ.");
  }

  const manifest = new Map<string, ManifestItem>();
  for (const [, attributes] of packageXml.matchAll(/<item\b([^>]*)\/?>/gi)) {
    const id = readAttribute(attributes, "id");
    const href = readAttribute(attributes, "href");
    const mediaType = readAttribute(attributes, "media-type");
    if (!id || !href || !mediaType) continue;
    manifest.set(id, {
      id,
      href,
      mediaType,
      properties: readAttribute(attributes, "properties") ?? "",
    });
  }

  const spine = packageXml.match(/<spine\b[^>]*>([\s\S]*?)<\/spine\s*>/i)?.[1];
  if (!spine) throw new Error("EPUB không có danh sách chương (spine).");

  const chapterItems = [...spine.matchAll(/<itemref\b([^>]*)\/?>/gi)]
    .map(([, attributes]) =>
      manifest.get(readAttribute(attributes, "idref") ?? ""),
    )
    .filter(
      (item): item is ManifestItem =>
        item?.mediaType === "application/xhtml+xml",
    );

  const chapters: Chapter[] = [];
  for (const item of chapterItems) {
    const path = resolveArchivePath(packagePath, item.href);
    const document = await zip.file(path)?.async("string");
    if (!document) continue;

    const title = documentTitle(document) || `Chương ${chapters.length + 1}`;
    const content = documentContent(document, title);
    if (!htmlToText(content).trim()) continue;
    chapters.push({
      title,
      url: `epub://chapter/${chapters.length + 1}`,
      volumeTitle: "Nội dung",
      content,
    });
  }
  if (!chapters.length)
    throw new Error("Không tìm thấy chương đọc được trong EPUB.");

  const metadataXml =
    packageXml.match(/<metadata\b[^>]*>([\s\S]*?)<\/metadata\s*>/i)?.[1] ?? "";
  const cover = await readCover(zip, packagePath, metadataXml, manifest);
  const metadata: BookMetadata = {
    sourceUrl: readElementText(metadataXml, "source"),
    title: readElementText(metadataXml, "title") || fallbackTitle,
    author: readElementText(metadataXml, "creator"),
    description: readElementText(metadataXml, "description"),
    tags: [...allElementTexts(metadataXml, "subject")].join(", "),
    delayMs: DEFAULT_CRAWL_DELAY_MS,
    randomDelayMs: 0,
    ...(cover ? { coverUrl: cover } : {}),
  };

  return { metadata, chapters };
}

async function readCover(
  zip: JSZip,
  packagePath: string,
  metadataXml: string,
  manifest: Map<string, ManifestItem>,
) {
  const legacyCoverId = [...metadataXml.matchAll(/<meta\b([^>]*)\/?>/gi)]
    .map(([, attributes]) =>
      readAttribute(attributes, "name") === "cover"
        ? readAttribute(attributes, "content")
        : undefined,
    )
    .find(Boolean);
  const coverItem = [...manifest.values()].find(
    (item) =>
      item.properties.split(/\s+/).includes("cover-image") ||
      item.id === legacyCoverId,
  );
  if (!coverItem || !coverItem.mediaType.startsWith("image/")) return undefined;

  const cover = await zip
    .file(resolveArchivePath(packagePath, coverItem.href))
    ?.async("uint8array");
  if (!cover) return undefined;
  return `data:${coverItem.mediaType};base64,${toBase64(cover)}`;
}

function documentTitle(document: string) {
  const body =
    document.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? document;
  const heading =
    body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i)?.[1] ??
    body.match(/<h2\b[^>]*>([\s\S]*?)<\/h2\s*>/i)?.[1] ??
    document.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1];
  return heading ? htmlToText(heading).trim() : "";
}

function documentContent(document: string, title: string) {
  const body =
    document.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? document;
  return body.replace(
    /<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i,
    (heading, content: string) =>
      htmlToText(content).trim() === title ? "" : heading,
  );
}

function readElementText(xml: string, name: string) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = xml.match(
    new RegExp(
      `<(?:[\\w.-]+:)?${escapedName}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escapedName}\\s*>`,
      "i",
    ),
  );
  return match ? xmlText(match[1]) : "";
}

function* allElementTexts(xml: string, name: string) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const expression = new RegExp(
    `<(?:[\\w.-]+:)?${escapedName}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escapedName}\\s*>`,
    "gi",
  );
  for (const match of xml.matchAll(expression)) {
    const value = xmlText(match[1]);
    if (value) yield value;
  }
}

function xmlText(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(
      /&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi,
      (_match, entity: string) => {
        if (entity.startsWith("#x"))
          return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
        if (entity.startsWith("#"))
          return String.fromCodePoint(Number(entity.slice(1)));
        return (
          { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[
            entity.toLowerCase()
          ] ?? ""
        );
      },
    )
    .trim();
}

function readAttribute(attributes: string, name: string) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = attributes.match(
    new RegExp(`(?:^|\\s)${escapedName}\\s*=\\s*(["'])(.*?)\\1`, "i"),
  );
  return match ? xmlText(match[2]) : undefined;
}

function resolveArchivePath(packagePath: string, href: string) {
  const target = href.split(/[?#]/, 1)[0];
  const decoded = decodeURIComponent(target);
  const parts = decoded.startsWith("/")
    ? []
    : packagePath.split("/").slice(0, -1);
  for (const part of decoded.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function toBase64(bytes: Uint8Array) {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let encoded = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    encoded += alphabet[first >> 2];
    encoded += alphabet[((first & 3) << 4) | ((second ?? 0) >> 4)];
    encoded +=
      second === undefined
        ? "="
        : alphabet[((second & 15) << 2) | ((third ?? 0) >> 6)];
    encoded += third === undefined ? "=" : alphabet[third & 63];
  }
  return encoded;
}
