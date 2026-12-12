import { htmlToText } from "~/content/plainText";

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
