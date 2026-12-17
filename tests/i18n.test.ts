import assert from "node:assert/strict";
import test from "node:test";
import { detectBrowserLocale, getTranslations, resolveLocale } from "~/i18n";

test("detects supported browser locales and falls back to English", () => {
  assert.equal(detectBrowserLocale(["vi-VN", "en-US"]), "vi");
  assert.equal(detectBrowserLocale(["zh-CN", "en"]), "zh");
  assert.equal(detectBrowserLocale(["zh-TW"]), "zh");
  assert.equal(detectBrowserLocale(["en-GB"]), "en");
  assert.equal(detectBrowserLocale(["ja-JP", "fr-FR"]), "en");
  assert.equal(detectBrowserLocale([]), "en");
});

test("resolves explicit locale preference over browser languages", () => {
  assert.equal(resolveLocale("auto", ["vi-VN"]), "vi");
  assert.equal(resolveLocale("en", ["vi-VN"]), "en");
  assert.equal(resolveLocale("zh", ["en-US"]), "zh");
  assert.equal(resolveLocale("vi", ["zh-CN"]), "vi");
});

test("provides localized EPUB TOC headers for English, Vietnamese, and Chinese", () => {
  assert.equal(getTranslations("en").epub.tocTitle, "Table of Contents");
  assert.equal(getTranslations("vi").epub.tocTitle, "Mục lục");
  assert.equal(getTranslations("zh").epub.tocTitle, "目录");
});
