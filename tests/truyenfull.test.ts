import assert from "node:assert/strict";
import test from "node:test";
import { readChapterLinks, readLastCatalogPage } from "~/sites/truyenfull/book";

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

function anchor(href: string, title = "") {
  return {
    getAttribute: (name: string) => (name === "href" ? href : null),
    textContent: title,
  } as unknown as HTMLAnchorElement;
}
