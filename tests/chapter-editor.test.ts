import assert from "node:assert/strict";
import test from "node:test";
import {
  chapterContentToText,
  chapterEditorTextToContent,
} from "~/content/chapterEditor";

test("converts chapter markup into editable plain text", () => {
  assert.equal(
    chapterContentToText("<p>First line</p><p>Second line</p>"),
    "First line\n\nSecond line",
  );
});

test("escapes edited text and preserves its line breaks as chapter content", () => {
  assert.equal(
    chapterEditorTextToContent("A & B\n2 < 3"),
    "A &amp; B<br/>2 &lt; 3",
  );
  assert.equal(
    chapterContentToText(chapterEditorTextToContent("A & B\n2 < 3")),
    "A & B\n2 < 3",
  );
});
