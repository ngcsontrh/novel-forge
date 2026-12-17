---
name: add-site-adapter
description: >-
  Add a new web novel source adapter to NovelForge, register it, configure
  Chrome host permissions, add unit tests, and update documentation.
---

# Add a Site Adapter

Follow this checklist whenever adding support for a new web novel website.

## Steps

1. **Inspect existing adapters**
   - Review `src/sites/types.ts` for the `SiteAdapter` interface.
   - Reference a recent adapter (e.g., `src/sites/truyenfull/` or
     `src/sites/shuba69/`) for file layout:
     - `url.ts` — URL matching, normalization, and safety validation
     - `book.ts` — book metadata & chapter list extraction
     - `chapter.ts` — chapter content fetching & HTML cleanup
     - `site.ts` — `SiteAdapter` object assembly
     - `index.ts` — barrel exporting the adapter (and pure helpers for tests)

2. **Implement isolated adapter module**
   - Create `src/sites/<site>/` using `~/` internal imports.
   - Keep all site-specific selectors, regexes, pagination, anti-bot rendering
     (`loadRenderedHtml` / `loadRenderedImage`), and cleanup strictly inside
     `src/sites/<site>/`.
   - Export pure parsing helpers so Node unit tests can test them without
     network calls.

3. **Register the adapter**
   - Add the adapter to `src/sites/registry.ts`.

4. **Update Chrome permissions**
   - Add the required HTTPS origins (book domain + cover CDN if applicable) to
     `host_permissions` in `manifest.config.ts`.

5. **Add unit tests**
   - Add URL normalization tests to `tests/book-url.test.ts`.
   - Create `tests/<site>.test.ts` covering metadata parsing, chapter ordering,
     deduplication, and chapter content cleanup.

6. **Update documentation & verify**
   - Add the new source to the Supported Sources table in `README.md`,
     `README.vi.md`, and `README.zh.md`.
   - Run `pnpm format` and `pnpm check`.
