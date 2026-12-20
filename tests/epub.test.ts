import assert from "node:assert/strict";
import test from "node:test";
import JSZip from "jszip";
import { navigationDocument } from "~/epub/documents";
import type { EpubChapter, EpubVolume } from "~/epub/model";
import {
  buildEpub,
  buildEpubParts,
  estimateEpubPartCount,
  fitCoverDimensions,
  normalizeEpubOptions,
  readEpub,
  safeFilename,
  safePartFilename,
  splitChaptersIntoParts,
} from "~/epub";
import type { BookMetadata, Chapter } from "~/types";

const metadata: BookMetadata = {
  sourceUrl: "https://docln.sbs/truyen/example?a=1&b=2",
  title: "Tên <truyện> & thử nghiệm",
  author: "Tác giả",
  description: "Mô tả",
  tags: "Fantasy, Phiêu lưu",
  delayMs: 2500,
  randomDelayMs: 0,
};

const chapters: Chapter[] = [
  {
    title: "Chương <1>",
    url: "https://docln.sbs/truyen/example/c1-example",
    volumeTitle: "Volume & Một",
    content: "<p>Nội dung chương một.</p>",
  },
  {
    title: "Chương 2",
    url: "https://docln.sbs/truyen/example/c2-example",
    volumeTitle: "Volume & Một",
    content: "<p>Nội dung chương hai.</p>",
  },
];

test("builds a readable EPUB archive with metadata, navigation and chapters", async () => {
  const groupedChapters = chapters.map((chapter, index) => ({
    ...chapter,
    volumeTitle: index === 0 ? "Volume & Một" : "Volume & Hai",
  }));
  const epub = await buildEpub(metadata, groupedChapters);
  const zip = await JSZip.loadAsync(await epub.arrayBuffer());

  assert.equal(
    await zip.file("mimetype")?.async("string"),
    "application/epub+zip",
  );
  assert.ok(zip.file("META-INF/container.xml"));
  assert.equal(zip.file("OEBPS/style.css"), null);

  const packageXml = await zip.file("OEBPS/content.opf")!.async("string");
  assert.match(
    packageXml,
    /<dc:title>Tên &lt;truyện&gt; &amp; thử nghiệm<\/dc:title>/,
  );
  assert.match(packageXml, /<dc:subject>Fantasy<\/dc:subject>/);
  assert.match(
    packageXml,
    /<itemref idref="chapter-1"\/><itemref idref="chapter-2"\/>/,
  );
  assert.doesNotMatch(packageXml, /style\.css/);

  const navigation = await zip.file("OEBPS/nav.xhtml")!.async("string");
  assert.match(navigation, /<span>Volume &amp; Một<\/span>/);
  assert.match(navigation, /<span>Volume &amp; Hai<\/span>/);
  assert.match(navigation, /href="chapter-0001.xhtml">Chương &lt;1&gt;<\/a>/);
  assert.match(navigation, /href="chapter-0002.xhtml">Chương 2<\/a>/);

  const firstChapter = await zip
    .file("OEBPS/chapter-0001.xhtml")!
    .async("string");
  assert.match(
    firstChapter,
    /<h1>Chương &lt;1&gt;<\/h1><p>Nội dung chương một.<\/p>/,
  );
});

test("exports EPUB chapter content without source HTML styling", async () => {
  const epub = await buildEpub(metadata, [
    {
      ...chapters[0],
      content:
        '<p style="color:red">Nội dung <strong>quan trọng</strong>.</p>' +
        "<style>p { color: red }</style><p>Dòng<br/>mới &amp; nguyên vẹn.</p>",
    },
  ]);
  const zip = await JSZip.loadAsync(await epub.arrayBuffer());
  const chapter = await zip.file("OEBPS/chapter-0001.xhtml")!.async("string");

  assert.match(
    chapter,
    /<p>Nội dung quan trọng\.<\/p><p>Dòng<br\/>mới &amp; nguyên vẹn\.<\/p>/,
  );
  assert.doesNotMatch(chapter, /color:red|<style>|<strong>/);
});

test("lists chapters directly when the catalog has a single volume group", () => {
  const epubChapters: EpubChapter[] = chapters.map((chapter, index) => ({
    ...chapter,
    id: `chapter-${index + 1}`,
    file: `chapter-${String(index + 1).padStart(4, "0")}.xhtml`,
  }));
  const volume: EpubVolume = { title: "Tập 1", chapters: epubChapters };
  const navigation = navigationDocument([volume]);

  assert.match(
    navigation,
    /<ol><li><a href="chapter-0001\.xhtml">Chương &lt;1&gt;<\/a><\/li>/,
  );
  assert.doesNotMatch(navigation, /<span>/);
});

test("creates an operating-system-safe EPUB filename", () => {
  assert.equal(safeFilename("  Tên: truyện?  "), "Tên truyện.epub");
  assert.equal(safeFilename('<>:"/\\|?*\u0000'), "truyen.epub");
});

test("reads EPUB metadata and chapters in spine order for the normal export workflow", async () => {
  const source = new JSZip();
  source.file(
    "META-INF/container.xml",
    '<?xml version="1.0"?><container>' +
      '<rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>',
  );
  source.file("mimetype", "application/epub+zip");
  source.file(
    "OPS/book.opf",
    `<?xml version="1.0"?>
    <package><metadata>
      <dc:title>Truyện &amp; Tên</dc:title>
      <dc:creator>Tác giả</dc:creator>
      <dc:description>Mô tả sách</dc:description>
      <dc:source>https://example.com/book</dc:source>
      <dc:subject>Fantasy</dc:subject><dc:subject>Adventure</dc:subject>
      <meta name="cover" content="cover-image"/>
    </metadata><manifest>
      <item id="cover-page" href="Text/cover.xhtml" media-type="application/xhtml+xml"/>
      <item id="one" href="Text/one.xhtml" media-type="application/xhtml+xml"/>
      <item id="two" href="Text/two.xhtml" media-type="application/xhtml+xml"/>
      <item id="cover-image" href="../Images/cover.png" media-type="image/png"/>
    </manifest><spine><itemref idref="cover-page"/><itemref idref="two"/><itemref idref="one"/></spine></package>`,
  );
  source.file(
    "OPS/Text/cover.xhtml",
    '<html><body><svg><path d="M0 0"/></svg></body></html>',
  );
  source.file(
    "OPS/Text/one.xhtml",
    "<html><head><title>One</title></head><body><p>First</p></body></html>",
  );
  source.file(
    "OPS/Text/two.xhtml",
    "<html><head><title>Two</title></head>" +
      "<body><p>Second <strong>chapter</strong></p></body></html>",
  );
  source.file("Images/cover.png", new Uint8Array([1, 2, 3]));

  const imported = await readEpub(
    await source.generateAsync({ type: "blob" }),
    "Fallback title",
  );
  assert.equal(imported.metadata.title, "Truyện & Tên");
  assert.equal(imported.metadata.author, "Tác giả");
  assert.equal(imported.metadata.sourceUrl, "https://example.com/book");
  assert.equal(imported.metadata.tags, "Fantasy, Adventure");
  assert.equal(imported.metadata.coverUrl, "data:image/png;base64,AQID");
  assert.deepEqual(
    imported.chapters.map(({ title }) => title),
    ["Two", "One"],
  );
  assert.match(
    imported.chapters[0].content,
    /Second <strong>chapter<\/strong>/,
  );

  const exported = await buildEpub(imported.metadata, imported.chapters);
  const zip = await JSZip.loadAsync(await exported.arrayBuffer());
  const chapter = await zip.file("OEBPS/chapter-0001.xhtml")!.async("string");
  assert.match(chapter, /<p>Second chapter<\/p>/);
  assert.doesNotMatch(chapter, /<strong>/);
});

test("rejects invalid EPUB uploads with a clear error", async () => {
  const source = new JSZip();
  source.file("mimetype", "text/plain");

  await assert.rejects(
    readEpub(await source.generateAsync({ type: "blob" })),
    /không phải EPUB hợp lệ/,
  );
});

test("scales oversized covers proportionally without upscaling small covers", () => {
  assert.deepEqual(fitCoverDimensions(1200, 1800, 600), {
    width: 600,
    height: 900,
  });
  assert.deepEqual(fitCoverDimensions(400, 600, 600), {
    width: 400,
    height: 600,
  });
  assert.deepEqual(fitCoverDimensions(800, 2400, 600, 960), {
    width: 320,
    height: 960,
  });
});

test("normalizes EPUB options within safe bounds", () => {
  const normalized = normalizeEpubOptions({
    coverMaxWidth: 50,
    coverQuality: 2,
    compressionLevel: 99,
    includeCover: false,
  });

  assert.equal(normalized.coverMaxWidth, 200);
  assert.equal(normalized.coverQuality, 0.95);
  assert.equal(normalized.compressionLevel, 9);
  assert.equal(normalized.includeCover, false);
});

test("builds ultra-lightweight pure EPUB 3 without CSS, NCX, empty metadata, or disabled cover", async () => {
  const minimalMetadata: BookMetadata = {
    sourceUrl: "",
    title: "Truyện siêu nhẹ",
    author: "",
    description: "   ",
    tags: "",
    delayMs: 0,
    randomDelayMs: 0,
    coverUrl: "data:image/png;base64,AQID",
  };

  const epub = await buildEpub(minimalMetadata, chapters, {
    includeCover: false,
    compressionLevel: 9,
  });
  const zip = await JSZip.loadAsync(await epub.arrayBuffer());

  assert.equal(zip.file("OEBPS/style.css"), null);
  assert.equal(zip.file("OEBPS/toc.ncx"), null);
  assert.equal(zip.file("OEBPS/cover.png"), null);
  assert.equal(zip.file("OEBPS/cover.jpg"), null);
  assert.ok(zip.file("OEBPS/nav.xhtml"));

  const opf = await zip.file("OEBPS/content.opf")!.async("string");
  assert.match(opf, /xmlns="http:\/\/www\.idpf\.org\/2007\/opf"/);
  assert.match(opf, /version="3\.0"/);
  assert.doesNotMatch(
    opf,
    /<dc:description>|<dc:source>|<dc:subject>|cover-image|toc\.ncx/,
  );
});

test("localizes EPUB 3 TOC header and language metadata for en, vi, and zh", async () => {
  const cases = [
    {
      language: "en" as const,
      tocTitle: "Table of Contents",
      author: "Unknown",
    },
    { language: "vi" as const, tocTitle: "Mục lục", author: "Không rõ" },
    { language: "zh" as const, tocTitle: "目录", author: "未知" },
  ];

  for (const item of cases) {
    const epub = await buildEpub({ ...metadata, author: "" }, chapters, {
      language: item.language,
      includeCover: false,
    });
    const zip = await JSZip.loadAsync(await epub.arrayBuffer());
    const opf = await zip.file("OEBPS/content.opf")!.async("string");
    const nav = await zip.file("OEBPS/nav.xhtml")!.async("string");

    assert.match(
      opf,
      new RegExp(`<dc:language>${item.language}</dc:language>`),
    );
    assert.match(opf, new RegExp(`<dc:creator>${item.author}</dc:creator>`));
    assert.match(nav, new RegExp(`lang="${item.language}"`));
    assert.match(nav, new RegExp(`<title>${item.tocTitle}</title>`));
    assert.match(nav, new RegExp(`<h1>${item.tocTitle}</h1>`));
  }
});

test("normalizes EPUB split options within safe bounds", () => {
  const defaults = normalizeEpubOptions();
  assert.equal(defaults.splitMode, "none");
  assert.equal(defaults.chaptersPerPart, 500);
  assert.equal(defaults.partCount, 2);

  const clamped = normalizeEpubOptions({
    splitMode: "invalid" as unknown as "none",
    chaptersPerPart: 0,
    partCount: 500,
  });
  assert.equal(clamped.splitMode, "none");
  assert.equal(clamped.chaptersPerPart, 1);
  assert.equal(clamped.partCount, 100);

  const highChapters = normalizeEpubOptions({
    splitMode: "chapters",
    chaptersPerPart: 99_999,
    partCount: 1,
  });
  assert.equal(highChapters.splitMode, "chapters");
  assert.equal(highChapters.chaptersPerPart, 50_000);
  assert.equal(highChapters.partCount, 2);
});

test("splits chapters by chunk size or evenly by part count without empty parts", () => {
  const sampleChapters: Chapter[] = Array.from({ length: 7 }, (_, index) => ({
    title: `Chương ${index + 1}`,
    url: `https://example.com/c${index + 1}`,
    volumeTitle: "Tập 1",
    content: `<p>Nội dung ${index + 1}</p>`,
  }));

  assert.deepEqual(
    splitChaptersIntoParts([], {
      splitMode: "chapters",
      chaptersPerPart: 3,
      partCount: 2,
    }),
    [],
  );
  assert.equal(
    estimateEpubPartCount(0, {
      splitMode: "chapters",
      chaptersPerPart: 3,
      partCount: 2,
    }),
    0,
  );

  const single = splitChaptersIntoParts(sampleChapters, {
    splitMode: "none",
    chaptersPerPart: 2,
    partCount: 3,
  });
  assert.equal(single.length, 1);
  assert.equal(single[0].length, 7);
  assert.equal(
    estimateEpubPartCount(7, {
      splitMode: "none",
      chaptersPerPart: 2,
      partCount: 3,
    }),
    1,
  );

  const byChapters = splitChaptersIntoParts(sampleChapters, {
    splitMode: "chapters",
    chaptersPerPart: 3,
    partCount: 2,
  });
  assert.deepEqual(
    byChapters.map((part) => part.length),
    [3, 3, 1],
  );
  assert.equal(
    estimateEpubPartCount(7, {
      splitMode: "chapters",
      chaptersPerPart: 3,
      partCount: 2,
    }),
    3,
  );

  const exactChapters = splitChaptersIntoParts(sampleChapters.slice(0, 6), {
    splitMode: "chapters",
    chaptersPerPart: 3,
    partCount: 2,
  });
  assert.deepEqual(
    exactChapters.map((part) => part.length),
    [3, 3],
  );

  const fewerThanLimit = splitChaptersIntoParts(sampleChapters.slice(0, 2), {
    splitMode: "chapters",
    chaptersPerPart: 10,
    partCount: 2,
  });
  assert.deepEqual(
    fewerThanLimit.map((part) => part.length),
    [2],
  );

  const byParts = splitChaptersIntoParts(sampleChapters, {
    splitMode: "parts",
    chaptersPerPart: 500,
    partCount: 3,
  });
  assert.deepEqual(
    byParts.map((part) => part.length),
    [3, 2, 2],
  );
  assert.equal(
    estimateEpubPartCount(7, {
      splitMode: "parts",
      chaptersPerPart: 500,
      partCount: 3,
    }),
    3,
  );

  const cappedParts = splitChaptersIntoParts(sampleChapters.slice(0, 3), {
    splitMode: "parts",
    chaptersPerPart: 500,
    partCount: 10,
  });
  assert.deepEqual(
    cappedParts.map((part) => part.length),
    [1, 1, 1],
  );
  assert.equal(
    estimateEpubPartCount(3, {
      splitMode: "parts",
      chaptersPerPart: 500,
      partCount: 10,
    }),
    3,
  );
});

test("creates zero-padded operating-system-safe part filenames", () => {
  assert.equal(safePartFilename("Truyện", 1, 1), "Truyện.epub");
  assert.equal(safePartFilename("Truyện?", 1, 10), "Truyện - 01.epub");
  assert.equal(safePartFilename("Truyện?", 10, 10), "Truyện - 10.epub");
  assert.equal(safePartFilename("Truyện", 5, 100), "Truyện - 005.epub");
  assert.equal(safePartFilename("Truyện", 100, 100), "Truyện - 100.epub");
});

test("builds single EPUB preserving title when splitMode is none or fits in one part", async () => {
  const singleParts = await buildEpubParts(
    { ...metadata, title: "Bộ truyện nhỏ" },
    chapters,
    { splitMode: "chapters", chaptersPerPart: 10, includeCover: false },
  );
  assert.equal(singleParts.length, 1);
  assert.equal(singleParts[0].filename, "Bộ truyện nhỏ.epub");
  assert.equal(singleParts[0].partNumber, 1);
  assert.equal(singleParts[0].totalParts, 1);
  assert.equal(singleParts[0].chapterCount, 2);

  const zip = await JSZip.loadAsync(await singleParts[0].blob.arrayBuffer());
  const opf = await zip.file("OEBPS/content.opf")!.async("string");
  assert.match(opf, /<dc:title>Bộ truyện nhỏ<\/dc:title>/);
});

test("builds valid multi-part pure EPUB 3 files with distinct titles, identifiers, and localized labels", async () => {
  const fiveChapters: Chapter[] = Array.from({ length: 5 }, (_, index) => ({
    title: `Chapter ${index + 1}`,
    url: `https://example.com/c${index + 1}`,
    volumeTitle: "Volume 1",
    content: `<p>Body ${index + 1}</p>`,
  }));

  const progressCalls: Array<[number, number]> = [];
  const parts = await buildEpubParts(
    { ...metadata, title: "Long Novel" },
    fiveChapters,
    {
      language: "vi",
      includeCover: false,
      splitMode: "chapters",
      chaptersPerPart: 2,
    },
    (partNumber, totalParts) => progressCalls.push([partNumber, totalParts]),
  );

  assert.equal(parts.length, 3);
  assert.deepEqual(progressCalls, [
    [1, 3],
    [2, 3],
    [3, 3],
  ]);
  assert.deepEqual(
    parts.map((part) => part.filename),
    ["Long Novel - 01.epub", "Long Novel - 02.epub", "Long Novel - 03.epub"],
  );
  assert.deepEqual(
    parts.map((part) => part.chapterCount),
    [2, 2, 1],
  );

  const identifiers = new Set<string>();
  const expectedChapters = [
    ["Chapter 1", "Chapter 2"],
    ["Chapter 3", "Chapter 4"],
    ["Chapter 5"],
  ];

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    const zip = await JSZip.loadAsync(await part.blob.arrayBuffer());
    assert.equal(zip.file("OEBPS/style.css"), null);
    assert.equal(zip.file("OEBPS/toc.ncx"), null);
    assert.ok(zip.file("OEBPS/nav.xhtml"));

    const opf = await zip.file("OEBPS/content.opf")!.async("string");
    const partLabel = String(index + 1).padStart(2, "0");
    assert.match(
      opf,
      new RegExp(`<dc:title>Long Novel \\(Phần ${partLabel}/03\\)</dc:title>`),
    );
    const idMatch = opf.match(
      /<dc:identifier id="book-id">([^<]+)<\/dc:identifier>/,
    );
    assert.ok(idMatch);
    identifiers.add(idMatch[1]);

    const nav = await zip.file("OEBPS/nav.xhtml")!.async("string");
    for (const title of expectedChapters[index]) {
      assert.match(nav, new RegExp(`>${title}</a>`));
    }
    for (let other = 0; other < expectedChapters.length; other += 1) {
      if (other === index) continue;
      for (const title of expectedChapters[other]) {
        assert.doesNotMatch(nav, new RegExp(`>${title}</a>`));
      }
    }
  }
  assert.equal(identifiers.size, 3);

  const localeCases = [
    { language: "en" as const, expectedTitle: "Long Novel (Part 01/02)" },
    { language: "vi" as const, expectedTitle: "Long Novel (Phần 01/02)" },
    { language: "zh" as const, expectedTitle: "Long Novel（第01/02卷）" },
  ];

  for (const item of localeCases) {
    const localizedParts = await buildEpubParts(
      { ...metadata, title: "Long Novel" },
      fiveChapters,
      {
        language: item.language,
        includeCover: false,
        splitMode: "parts",
        partCount: 2,
      },
    );
    assert.equal(localizedParts.length, 2);
    assert.deepEqual(
      localizedParts.map((part) => part.chapterCount),
      [3, 2],
    );

    const firstZip = await JSZip.loadAsync(
      await localizedParts[0].blob.arrayBuffer(),
    );
    const opf = await firstZip.file("OEBPS/content.opf")!.async("string");
    assert.ok(opf.includes(`<dc:title>${item.expectedTitle}</dc:title>`));
  }
});
