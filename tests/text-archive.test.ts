import assert from "node:assert/strict";
import test from "node:test";
import JSZip from "jszip";
import {
  buildTextArchive,
  safeZipFilename,
  textChapterFilename,
} from "~/export/textArchive";
import type { Chapter } from "~/types";

const chapters: Chapter[] = [
  {
    title: "Chương 1: Khởi đầu",
    url: "https://example.com/chapter-1",
    volumeTitle: "Tập 1",
    content: "<p>Nội dung &amp; mở đầu.</p><p>Dòng tiếp theo.</p>",
  },
  {
    title: "Chương/2?",
    url: "https://example.com/chapter-2",
    volumeTitle: "Tập 1",
    content: "Nội dung chương hai.",
  },
];

test("builds a ZIP containing numbered plain-text chapter files", async () => {
  const archive = await buildTextArchive(chapters);
  const zip = await JSZip.loadAsync(await archive.arrayBuffer());

  assert.deepEqual(Object.keys(zip.files), [
    "0001 - Chương 1 Khởi đầu.txt",
    "0002 - Chương2.txt",
  ]);
  assert.equal(
    await zip.file("0001 - Chương 1 Khởi đầu.txt")!.async("string"),
    "Nội dung & mở đầu.\n\nDòng tiếp theo.",
  );
  assert.equal(
    await zip.file("0002 - Chương2.txt")!.async("string"),
    "Nội dung chương hai.",
  );
});

test("creates safe ZIP and chapter filenames", () => {
  assert.equal(safeZipFilename(" Tên: truyện? "), "Tên truyện.zip");
  assert.equal(textChapterFilename(0, '<>:"/\\|?*\u0000'), "0001 - Chương.txt");
});
