const CANONICAL_HOST = "truyenfull.live";
const SUPPORTED_HOSTS = new Set(["truyenfull.live", "www.truyenfull.live"]);
const RESERVED_PATHS = new Set([
  "danh-sach",
  "the-loai",
  "tac-gia",
  "tim-kiem",
  "tag",
]);

export const TRUYENFULL_BOOK_URL_HINT =
  "Hãy nhập URL truyện dạng https://truyenfull.live/dai-niet-ban/.";

export function isTruyenFullBookUrl(value: string) {
  return parseSupportedBookUrl(value) !== undefined;
}

export function normalizeTruyenFullBookUrl(value: string) {
  const url = parseSupportedBookUrl(value);
  if (!url) throw new Error(TRUYENFULL_BOOK_URL_HINT);
  url.hostname = CANONICAL_HOST;
  url.protocol = "https:";
  url.pathname = `/${url.pathname.split("/").filter(Boolean)[0]}/`;
  url.search = "";
  url.hash = "";
  return url.href;
}

export function truyenFullCatalogPageUrl(bookUrl: string, page: number) {
  const normalized = normalizeTruyenFullBookUrl(bookUrl);
  const url = new URL(normalized);
  if (page > 1) url.pathname = `${url.pathname}trang-${page}/`;
  url.hash = "#list-chapter";
  return url.href;
}

function parseSupportedBookUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !SUPPORTED_HOSTS.has(url.hostname))
      return undefined;
    if (url.search || url.hash) {
      // Query and hash are ignored only by normalization, not by URL validation.
    }
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length !== 1) return undefined;
    if (RESERVED_PATHS.has(parts[0])) return undefined;
    return url;
  } catch {
    return undefined;
  }
}
