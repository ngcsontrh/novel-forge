import JSZip from "jszip";
import { htmlToText } from "~/content/plainText";
import type { Chapter } from "~/types";

function safeChapterTitle(title: string) {
  return title.replace(/[<>:"/\\|?*\p{Cc}]/gu, "").trim() || "Chương";
}

export function textChapterFilename(index: number, title: string) {
  return `${String(index + 1).padStart(4, "0")} - ${safeChapterTitle(title)}.txt`;
}

export function safeZipFilename(title: string) {
  const safeTitle =
    title.replace(/[<>:"/\\|?*\p{Cc}]/gu, "").trim() || "truyen";
  return `${safeTitle}.zip`;
}

export async function buildTextArchive(chapters: Chapter[]) {
  const zip = new JSZip();

  chapters.forEach((chapter, index) => {
    const content = htmlToText(chapter.content)
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    zip.file(textChapterFilename(index, chapter.title), content);
  });

  return zip.generateAsync({ type: "blob", mimeType: "application/zip" });
}
