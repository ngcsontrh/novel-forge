import assert from "node:assert/strict";
import test from "node:test";
import { isRenderedImageRequest } from "~/background/messages";
import {
  readChapterLinks,
  readLastCatalogPage,
  readTruyenFullCoverUrl,
} from "~/sites/truyenfull/book";
import { extractTruyenFullChapter } from "~/sites/truyenfull/chapter";

test("reads TruyenFull chapter links and deduplicates them", () => {
  const document = {
    querySelectorAll: (selector: string) =>
      selector === "#list-chapter a[href]"
        ? [
            anchor("/dai-niet-ban/quyen-1-chuong-1/", "Chương 1: Mở đầu"),
            anchor(
              "https://truyenfull.live/dai-niet-ban/quyen-1-chuong-1/",
              "Chương 1: Mở đầu",
            ),
            anchor("/dai-niet-ban/quyen-2-chuong-1/", "Chương 1: Tiếp theo"),
          ]
        : [],
  } as unknown as Document;

  assert.deepEqual(
    readChapterLinks(document, "https://truyenfull.live/dai-niet-ban/"),
    [
      {
        title: "Chương 1: Mở đầu",
        url: "https://truyenfull.live/dai-niet-ban/quyen-1-chuong-1/",
        volumeTitle: "Tất cả chương",
      },
      {
        title: "Chương 1: Tiếp theo",
        url: "https://truyenfull.live/dai-niet-ban/quyen-2-chuong-1/",
        volumeTitle: "Tất cả chương",
      },
    ],
  );
});

test("finds the last TruyenFull catalog page", () => {
  const document = {
    querySelectorAll: () => [
      anchor("/dai-niet-ban/trang-2/#list-chapter"),
      anchor("/dai-niet-ban/trang-20/#list-chapter"),
      anchor("/dai-niet-ban/trang-21/#other"),
    ],
  } as unknown as Document;

  assert.equal(readLastCatalogPage(document), 20);
});

test("reads TruyenFull cover URL from img src, data-src, and og:image fallback", () => {
  const bookUrl = "https://truyenfull.live/nga-duc-phong-thien/";

  const srcDoc = coverDocument({
    imgAttrs: { src: "/cover/relative.webp" },
    ogImage: "https://static.truyenfull.live/cover/og.webp",
  });
  assert.equal(
    readTruyenFullCoverUrl(srcDoc, bookUrl),
    "https://truyenfull.live/cover/relative.webp",
  );

  const dataSrcDoc = coverDocument({
    imgAttrs: { "data-src": "https://static.truyenfull.live/cover/lazy.webp" },
    ogImage: "https://static.truyenfull.live/cover/og.webp",
  });
  assert.equal(
    readTruyenFullCoverUrl(dataSrcDoc, bookUrl),
    "https://static.truyenfull.live/cover/lazy.webp",
  );

  const ogOnlyDoc = coverDocument({
    ogImage: "https://static.truyenfull.live/cover/og.webp",
  });
  assert.equal(
    readTruyenFullCoverUrl(ogOnlyDoc, bookUrl),
    "https://static.truyenfull.live/cover/og.webp",
  );

  const emptyDoc = coverDocument({});
  assert.equal(readTruyenFullCoverUrl(emptyDoc, bookUrl), undefined);
});

test("validates optional HTTPS refererUrl on load-rendered-image messages", () => {
  const imageUrl = "https://static.truyenfull.live/cover/book.webp";

  assert.equal(
    isRenderedImageRequest({ type: "load-rendered-image", url: imageUrl }),
    true,
  );
  assert.equal(
    isRenderedImageRequest({
      type: "load-rendered-image",
      url: imageUrl,
      refererUrl: "https://truyenfull.live/nga-duc-phong-thien/",
    }),
    true,
  );
  assert.equal(
    isRenderedImageRequest({
      type: "load-rendered-image",
      url: imageUrl,
      refererUrl: "http://truyenfull.live/nga-duc-phong-thien/",
    }),
    false,
  );
  assert.equal(
    isRenderedImageRequest({
      type: "load-rendered-image",
      url: imageUrl,
      refererUrl: 123,
    }),
    false,
  );
});

test("returns empty content instead of throwing when TruyenFull chapter body cleans to empty", () => {
  const chapterLink = {
    title: "Chương thông báo",
    url: "https://truyenfull.live/example/chuong-1/",
    volumeTitle: "Tất cả chương",
  };
  const document = chapterDocument({
    title: "Chương thông báo",
    innerHTML: "   \n  ",
  });

  assert.deepEqual(extractTruyenFullChapter(document, chapterLink), {
    ...chapterLink,
    title: "Chương thông báo",
    content: "",
  });
});

test("still throws when TruyenFull chapter container is missing", () => {
  const chapterLink = {
    title: "Chương lỗi",
    url: "https://truyenfull.live/example/chuong-2/",
    volumeTitle: "Tất cả chương",
  };
  const document = chapterDocument({ title: "Chương lỗi" });

  assert.throws(
    () => extractTruyenFullChapter(document, chapterLink),
    /Không tìm thấy nội dung: Chương lỗi/,
  );
});

function chapterDocument(options: { title?: string; innerHTML?: string }) {
  const content =
    options.innerHTML !== undefined
      ? ({
          cloneNode: () => ({
            querySelectorAll: () => [],
            innerHTML: options.innerHTML,
          }),
        } as unknown as HTMLElement)
      : null;
  const heading = options.title
    ? ({ textContent: options.title } as unknown as HTMLElement)
    : null;

  return {
    querySelector: (selector: string) => {
      if (selector === "#chapter-c") return content;
      if (selector === "h2 a.chapter-title") return heading;
      return null;
    },
  } as unknown as Document;
}

function coverDocument(options: {
  imgAttrs?: Record<string, string>;
  ogImage?: string;
}) {
  return {
    querySelector: (selector: string) => {
      if (selector === ".books .book img, .book img" && options.imgAttrs) {
        const attrs = options.imgAttrs;
        return {
          getAttribute: (name: string) => attrs[name] ?? null,
        } as unknown as HTMLImageElement;
      }
      if (selector === 'meta[property="og:image"]' && options.ogImage) {
        return {
          getAttribute: (name: string) =>
            name === "content" ? options.ogImage! : null,
        } as unknown as HTMLMetaElement;
      }
      return null;
    },
  } as unknown as Document;
}

function anchor(href: string, title = "") {
  return {
    getAttribute: (name: string) => (name === "href" ? href : null),
    textContent: title,
  } as unknown as HTMLAnchorElement;
}
