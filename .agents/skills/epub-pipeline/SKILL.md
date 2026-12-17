---
name: epub-pipeline
description: >-
  Modify NovelForge's EPUB 3 builder, importer, cover compression, or export
  options while preserving e-reader compatibility and ultra-lightweight output.
---

# EPUB 3 Pipeline Guidelines

Use this runbook when changing anything under `src/epub/`,
`src/services/bookExporter.ts`, `src/hooks/useEpubOptions.ts`, or
`src/components/export/EpubOptionsCard.tsx`.

## Non-Negotiable Invariants

1. **Pure EPUB 3 only:**
   - Navigation uses `OEBPS/nav.xhtml` (`properties="nav"`).
   - Do **not** generate EPUB 2 `toc.ncx`.
2. **Zero CSS:**
   - Do **not** add `style.css` or inline `style="..."` attributes.
   - Keep chapter markup minimal semantic XHTML (`<h1>`, `<p>`, `<br/>`) so
     Kindle, Kobo, Boox, KOReader, and other e-readers control styling natively.
3. **ZIP & Cover Optimization:**
   - `mimetype` MUST be stored with `compression: "STORE"`.
   - JPEG covers should use `compression: "STORE"`; text/XML entries use
     `DEFLATE` with `config.compressionLevel` (default `9`).
   - Cover compression converts images to JPEG on a white canvas background
     (preventing black PNG transparency), never upscales small covers, and falls
     back safely when Canvas APIs are unavailable (such as in Node unit tests).
4. **Clean OPF Metadata:**
   - Omit empty optional tags (`dc:description`, `dc:source`, `dc:subject`).
   - Escape all XML entities properly.
5. **Module Imports:**
   - Use `~/epub/...` imports inside `src/epub/index.ts` so Node's
     `tests/register-alias.mjs` resolves modules without `.ts` extensions.

## Verification

- Add or update assertions in `tests/epub.test.ts`.
- Run `pnpm format` and `pnpm check`.
