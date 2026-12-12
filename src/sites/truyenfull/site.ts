import { readTruyenFullBook } from "~/sites/truyenfull/book";
import { readTruyenFullChapter } from "~/sites/truyenfull/chapter";
import {
  isTruyenFullBookUrl,
  normalizeTruyenFullBookUrl,
} from "~/sites/truyenfull/url";
import type { SiteAdapter } from "~/sites/types";

export const truyenFullSite: SiteAdapter = {
  id: "truyenfull",
  defaultCrawlDelayMs: 2500,
  supportsBookUrl: isTruyenFullBookUrl,
  normalizeBookUrl: normalizeTruyenFullBookUrl,
  readBook: readTruyenFullBook,
  readChapter: readTruyenFullChapter,
};
