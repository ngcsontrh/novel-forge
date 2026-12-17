import assert from "node:assert/strict";
import test from "node:test";
import {
  applyChapterTranslation,
  normalizeBatchSize,
  translateChapterBatch,
} from "~/services/chapterTranslator";
import {
  filterModelsForLanguagePair,
  listTranslationProviders,
  requireTranslationProvider,
} from "~/translation";
import {
  buildEngineModelKey,
  chunkChapters,
  normalizeEngineBaseUrl,
  novelForgeEngineProvider,
} from "~/translation/providers/novelForgeEngine";
import type { Chapter } from "~/types";

test("registers Novel Forge Engine in the translation provider registry", () => {
  const providers = listTranslationProviders();
  assert.ok(providers.some((item) => item.id === "novel-forge-engine"));
  assert.equal(
    requireTranslationProvider("novel-forge-engine").name,
    "Novel Forge Engine",
  );
  assert.throws(() => requireTranslationProvider("unknown-provider"));
});

test("normalizes and validates Novel Forge Engine backend URLs", () => {
  assert.equal(
    normalizeEngineBaseUrl("  http://127.0.0.1:5197/// "),
    "http://127.0.0.1:5197",
  );
  assert.equal(
    normalizeEngineBaseUrl("https://translate.example.com/engine/"),
    "https://translate.example.com/engine",
  );
  assert.throws(() => normalizeEngineBaseUrl(""));
  assert.throws(() => normalizeEngineBaseUrl("ftp://127.0.0.1:5197"));
  assert.throws(() => normalizeEngineBaseUrl("not-a-url"));
});

test("splits chapter arrays into batches respecting max batch size", () => {
  const chunks = chunkChapters([1, 2, 3, 4, 5], 2);
  assert.deepEqual(chunks, [[1, 2], [3, 4], [5]]);
});

test("parses /api/health response and available models from Novel Forge Engine", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    assert.equal(String(input), "http://127.0.0.1:5197/api/health");
    return new Response(
      JSON.stringify({
        ok: true,
        defaultModel: "HachimiMT-60-QT",
        defaultDtype: "fp32",
        inferenceLoadedModels: ["HachimiMT-60-QT:fp32"],
        models: [
          {
            id: "HachimiMT-60-QT",
            dtype: "fp32",
            name: "HachimiMT 60M",
            available: true,
            loaded: true,
            supportedPairs: [{ source: "zh", target: "vi" }],
          },
          {
            id: "HachimiMT-40-QT",
            dtype: "int8",
            name: "HachimiMT 40M",
            available: false,
            loaded: false,
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const health = await novelForgeEngineProvider.checkHealth({
      baseUrl: "http://127.0.0.1:5197/",
    });
    assert.equal(health.ok, true);
    assert.equal(
      health.defaultModelKey,
      buildEngineModelKey("HachimiMT-60-QT", "fp32"),
    );
    assert.equal(health.models.length, 2);
    assert.equal(health.models[0].available, true);
    assert.equal(health.models[0].loaded, true);
    assert.deepEqual(health.models[0].supportedPairs, [
      { source: "zh", target: "vi" },
    ]);
    assert.equal(health.models[1].available, false);
    assert.deepEqual(health.models[1].supportedPairs, [
      { source: "zh", target: "vi" },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("preserves original text and re-translates from original via /api/translate for single chapters", async () => {
  const originalFetch = globalThis.fetch;
  const seenRequests: Array<{
    url: string;
    body: {
      model: string;
      dtype: string | null;
      title: string | null;
      text: string;
    };
  }> = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = JSON.parse(
      String(init?.body),
    ) as (typeof seenRequests)[0]["body"];
    seenRequests.push({ url, body });
    return new Response(
      JSON.stringify({
        model: `${body.model}:${body.dtype}`,
        elapsedMs: 42,
        title: `Đã dịch: ${body.title ?? ""}`,
        translation: `Bản dịch của ${body.text}`,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const model = {
      key: buildEngineModelKey("HachimiMT-60-QT", "int8"),
      id: "HachimiMT-60-QT",
      variant: "int8",
      name: "HachimiMT 60M",
      available: true,
      loaded: true,
      supportedPairs: [{ source: "zh", target: "vi" }] as const,
    };

    const sourceChapter: Chapter = {
      title: "第一章 开始",
      url: "https://example.com/c1",
      volumeTitle: "Volume 1",
      content: "<p>你好世界</p>",
    };

    const [firstPass] = await translateChapterBatch({
      provider: novelForgeEngineProvider,
      config: { baseUrl: "http://127.0.0.1:5197" },
      model,
      sourceLanguage: "zh",
      targetLanguage: "vi",
      chapters: [sourceChapter],
    });

    assert.equal(seenRequests[0].url, "http://127.0.0.1:5197/api/translate");
    assert.equal(firstPass.title, "Đã dịch: 第一章 开始");
    assert.equal(firstPass.content, "Bản dịch của 你好世界");
    assert.equal(firstPass.originalTitle, "第一章 开始");
    assert.equal(firstPass.originalContent, "<p>你好世界</p>");
    assert.equal(
      firstPass.translatedBy,
      "Novel Forge Engine · HachimiMT 60M (int8)",
    );

    // Re-translating must send the original Chinese text, not the previous Vietnamese translation.
    const [secondPass] = await translateChapterBatch({
      provider: novelForgeEngineProvider,
      config: { baseUrl: "http://127.0.0.1:5197" },
      model,
      sourceLanguage: "zh",
      targetLanguage: "vi",
      chapters: [firstPass],
    });

    assert.equal(seenRequests.length, 2);
    assert.equal(seenRequests[1].body.title, "第一章 开始");
    assert.equal(seenRequests[1].body.text, "你好世界");
    assert.equal(secondPass.originalTitle, "第一章 开始");
    assert.equal(secondPass.originalContent, "<p>你好世界</p>");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("applyChapterTranslation keeps existing original fields intact", () => {
  const chapter: Chapter = {
    title: "Bản dịch cũ",
    url: "https://example.com/c2",
    volumeTitle: "V1",
    content: "<p>Nội dung cũ</p>",
    originalTitle: "第二章",
    originalContent: "<p>原文</p>",
  };

  const updated = applyChapterTranslation(
    chapter,
    "Chương 2 mới",
    "Nội dung mới",
    "Novel Forge Engine",
  );

  assert.equal(updated.title, "Chương 2 mới");
  assert.equal(updated.content, "Nội dung mới");
  assert.equal(updated.originalTitle, "第二章");
  assert.equal(updated.originalContent, "<p>原文</p>");
});

test("filters available models by selected source and target language pair", async () => {
  const models = [
    {
      key: "m1",
      id: "HachimiMT-60-QT",
      variant: "fp32",
      name: "HachimiMT 60M",
      available: true,
      supportedPairs: [{ source: "zh" as const, target: "vi" as const }],
    },
    {
      key: "m2",
      id: "HachimiMT-40-QT",
      variant: "int8",
      name: "HachimiMT 40M",
      available: false,
      supportedPairs: [{ source: "zh" as const, target: "vi" as const }],
    },
  ];

  assert.deepEqual(filterModelsForLanguagePair(models, "", "vi"), []);
  assert.deepEqual(filterModelsForLanguagePair(models, "en", "vi"), []);
  assert.deepEqual(
    filterModelsForLanguagePair(models, "zh", "vi").map((m) => m.key),
    ["m1"],
  );

  await assert.rejects(
    novelForgeEngineProvider.translateChapters({
      config: { baseUrl: "http://127.0.0.1:5197" },
      model: models[0],
      sourceLanguage: "en",
      targetLanguage: "vi",
      chapters: [{ id: "c1", title: "Ch 1", text: "Hello" }],
    }),
    /does not support en -> vi/,
  );
});

test("normalizes batch size and reports incremental batch progress & saves", async () => {
  assert.equal(normalizeBatchSize(0, 200, 5), 1);
  assert.equal(normalizeBatchSize(999, 200, 5), 200);
  assert.equal(normalizeBatchSize(undefined, 200, 5), 5);
  assert.equal(normalizeBatchSize(12.6, 200, 5), 13);

  const originalFetch = globalThis.fetch;
  const batchSizesSeen: number[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/api/translate")) {
      const body = JSON.parse(String(init?.body)) as {
        title: string | null;
        text: string;
      };
      batchSizesSeen.push(1);
      return new Response(
        JSON.stringify({
          model: "hachimi60:fp32",
          elapsedMs: 10,
          title: `VI ${body.title ?? ""}`,
          translation: `VI ${body.text}`,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    const body = JSON.parse(String(init?.body)) as {
      chapters: Array<{ id: string; title: string | null; text: string }>;
    };
    batchSizesSeen.push(body.chapters.length);
    return new Response(
      JSON.stringify({
        model: "hachimi60:fp32",
        elapsedMs: 10,
        chapters: body.chapters.map((chapter) => ({
          id: chapter.id,
          title: `VI ${chapter.title ?? ""}`,
          translation: `VI ${chapter.text}`,
        })),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const sampleChapters: Chapter[] = [1, 2, 3, 4, 5].map((index) => ({
      title: `第${index}章`,
      url: `https://example.com/c${index}`,
      volumeTitle: "V1",
      content: `<p>内容${index}</p>`,
    }));
    const model = {
      key: buildEngineModelKey("hachimi60", "fp32"),
      id: "hachimi60",
      variant: "fp32",
      name: "Hachimi 60",
      available: true,
      supportedPairs: [{ source: "zh" as const, target: "vi" as const }],
    };

    const progressLog: Array<[number, number, number]> = [];
    const savedBatches: number[] = [];

    const result = await translateChapterBatch({
      provider: novelForgeEngineProvider,
      config: { baseUrl: "http://127.0.0.1:5197" },
      model,
      sourceLanguage: "zh",
      targetLanguage: "vi",
      chapters: sampleChapters,
      batchSize: 2,
      onProgress: (start, end, total) => progressLog.push([start, end, total]),
      onBatchComplete: (batch) => {
        savedBatches.push(batch.length);
      },
    });

    assert.equal(result.length, 5);
    assert.deepEqual(batchSizesSeen, [2, 2, 1]);
    assert.deepEqual(progressLog, [
      [1, 2, 5],
      [3, 4, 5],
      [5, 5, 5],
    ]);
    assert.deepEqual(savedBatches, [2, 2, 1]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
