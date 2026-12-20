import { htmlToText } from "~/content/plainText";
import { cleanNovelLine, formatNovelText } from "~/content/textFormatter";
import type { Chapter } from "~/types";

export function chapterContentToText(content: string) {
  return htmlToText(content).replace(/\n+$/, "");
}

export function chapterEditorTextToContent(text: string) {
  return text
    .split(/\r\n?|\n/)
    .map((line) =>
      line.replace(/[&<>]/g, (character) =>
        character === "&" ? "&amp;" : character === "<" ? "&lt;" : "&gt;",
      ),
    )
    .join("<br/>");
}

export function formatChapter(chapter: Chapter): Chapter {
  const text = chapterContentToText(chapter.content);
  const sourceText =
    chapter.originalContent !== undefined
      ? chapterContentToText(chapter.originalContent)
      : undefined;
  const formattedTitle =
    cleanNovelLine(chapter.title, chapter.originalTitle) ||
    chapter.title.trim();
  const formattedText = formatNovelText(text, sourceText);

  return {
    ...chapter,
    title: formattedTitle,
    content: chapterEditorTextToContent(formattedText),
  };
}
