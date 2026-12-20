import assert from "node:assert/strict";
import test from "node:test";
import { formatChapter } from "~/content/chapterEditor";
import {
  cleanNovelLine,
  formatChapterText,
  formatNovelText,
} from "~/content/textFormatter";
import type { Chapter } from "~/types";

test("removes space after opening quote and before closing quote", () => {
  const result = cleanNovelLine(
    "Lâm Trần nói: “ Đời này ta nhất định thành tiên! ”",
  );

  assert.equal(result, "Lâm Trần nói: “Đời này ta nhất định thành tiên!”");
});

test("converts nested quotes to single curly quotes", () => {
  const result = cleanNovelLine('“ Hắn từng nói " Đừng lùi bước " rồi mà! ”');

  assert.equal(result, "“Hắn từng nói ‘Đừng lùi bước’ rồi mà!”");
});

test("converts CJK corner and fullwidth quotes with nesting", () => {
  const result = cleanNovelLine(
    "「 Hắn nói 『 Tuyệt đối không thể 』 rồi bỏ đi. 」",
  );

  assert.equal(result, "“Hắn nói ‘Tuyệt đối không thể’ rồi bỏ đi.”");
});

test("balances missing closing quote", () => {
  const result = cleanNovelLine(
    "Lâm Trần lạnh giọng nói: “Ta sẽ không tha cho ngươi!",
  );

  assert.equal(result, "Lâm Trần lạnh giọng nói: “Ta sẽ không tha cho ngươi!”");
});

test("balances missing opening quote after colon", () => {
  const result = cleanNovelLine(
    "Lâm Trần lạnh giọng nói: Ta sẽ không tha cho ngươi!”",
  );

  assert.equal(result, "Lâm Trần lạnh giọng nói: “Ta sẽ không tha cho ngươi!”");
});

test("recovers quotes when source line was wrapped in quotes", () => {
  const result = cleanNovelLine(
    "Huyết hải vô nhai, vạn quỷ phệ tâm!",
    "“血海无涯，万鬼噬心！”",
  );

  assert.equal(result, "“Huyết hải vô nhai, vạn quỷ phệ tâm!”");
});

test("preserves English apostrophes while converting standalone single quotes", () => {
  const result = cleanNovelLine("He said: 'don't move!'");

  assert.equal(result, "He said: ‘Don't move!’");
});

test("capitalizes dialogue start and fixes adjacent spacing", () => {
  const result = cleanNovelLine(
    "“tiểu nhi cuồng vọng!”Lệ Vô Nhai cười lạnh:“ ếch ngồi đáy giếng!”",
  );

  assert.equal(
    result,
    "“Tiểu nhi cuồng vọng!” Lệ Vô Nhai cười lạnh: “Ếch ngồi đáy giếng!”",
  );
});

test("removes spaces inside fullwidth brackets and before punctuation", () => {
  const result = cleanNovelLine("【 Thông báo 】 Hắn dừng lại , rồi hỏi ?");

  assert.equal(result, "【Thông báo】 Hắn dừng lại, rồi hỏi?");
});

test("preserves line breaks across paragraphs", () => {
  const input = "Chương 1\n\nLâm Trần nói: “ đi thôi! ”";
  const result = formatNovelText(input);

  assert.equal(result, "Chương 1\n\nLâm Trần nói: “Đi thôi!”");
});

test("collapses excess blank lines and trims whitespace", () => {
  const input = "  First line  \r\n\r\n\r\n\r\n Second line \n \n Third line  ";
  const result = formatChapterText(input);

  assert.equal(result, "First line\n\nSecond line\n\nThird line");
  assert.equal(
    formatChapterText("First line\nSecond line"),
    "First line\nSecond line",
  );
});

test("applies chapter formatting after cleaning lines", () => {
  const input =
    '\r\n\r\n  Chương 1  \r\n\r\n\r\n\r\n  Lâm Trần nói: " đi thôi! "  \n\n\n';
  const result = formatNovelText(input);

  assert.equal(result, "Chương 1\n\nLâm Trần nói: “Đi thôi!”");
});

test("formats HTML chapter content and title with quotes and spacing", () => {
  const chapter: Chapter = {
    url: "https://example.com/ch-1",
    title: '  Chương 1 : " khởi đầu "  ',
    volumeTitle: "Tập 1",
    content:
      '<p>  Lâm Trần nói: " đi thôi! "  </p><p></p><p>【 Thông báo 】 Hắn dừng lại , rồi hỏi ?</p>',
  };

  const formatted = formatChapter(chapter);

  assert.equal(formatted.title, "Chương 1: “Khởi đầu”");
  assert.equal(
    formatted.content,
    "Lâm Trần nói: “Đi thôi!”<br/><br/>【Thông báo】 Hắn dừng lại, rồi hỏi?",
  );
});

test("preserves original fields and recovers dropped dialogue quotes from originalContent", () => {
  const chapter: Chapter = {
    url: "https://example.com/ch-2",
    title: "Chương 2",
    volumeTitle: "Tập 1",
    content: "<p>Huyết hải vô nhai, vạn quỷ phệ tâm!</p>",
    originalTitle: "第二章",
    originalContent: "<p>“血海无涯，万鬼噬心！”</p>",
    translatedBy: "NovelForge Engine · HachimiMT",
  };

  const formatted = formatChapter(chapter);

  assert.equal(formatted.title, "Chương 2");
  assert.equal(formatted.content, "“Huyết hải vô nhai, vạn quỷ phệ tâm!”");
  assert.equal(formatted.originalTitle, "第二章");
  assert.equal(formatted.originalContent, "<p>“血海无涯，万鬼噬心！”</p>");
  assert.equal(formatted.translatedBy, "NovelForge Engine · HachimiMT");
});
