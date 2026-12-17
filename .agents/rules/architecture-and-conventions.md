---
description: Core architecture, module boundaries, EPUB 3 invariants, and coding conventions for NovelForge.
---

# NovelForge — Architecture & Coding Conventions

## Project Overview

`NovelForge` is a Chrome Manifest V3 extension that converts web novels (or
existing `.epub` files) into ultra-lightweight **EPUB 3** ebooks (CSS-free,
e-reader-friendly) or plain-text **ZIP** archives.

## Project Layout

- `src/components/<feature>/` — Feature-scoped UI components with co-located CSS
  and a barrel `index.ts`:
  - `book/` — `BookMetadataForm`, `CoverEditor`
  - `chapters/` — `ChapterSelector`, `VolumeOption`, `ChapterEditor`,
    `selection.ts`
  - `export/` — `EpubOptionsCard`, `ExportActions`
  - `history/` — `EditHistoryDialog`
  - `layout/` — `AppHeader`, `StatusBanner`
  - `source/` — `BookSourceCard`
- `src/hooks/` — Focused state hooks (`useWorkflowStatus`, `useBookDraft`,
  `useEditHistory`, `useEpubOptions`, `useLocale`, `useTheme`) composed by thin
  coordinator `useBookWorkflow`.
- `src/i18n/` — Browser locale detection (`detect.ts`), typed dictionaries
  (`locales/{en,vi,zh}.ts`), `I18nContext` / `useI18n` (`context.ts`), and
  `I18nProvider.tsx`.
- `src/services/` — Business services (`bookSource`, `chapterContent`,
  `bookExporter`, `chapterCrawler`, `browser`, `resourceLoader`) and
  `src/services/storage/` IndexedDB repositories (`database`, `bookRepository`,
  `chapterRepository`, `editHistoryRepository`, `index.ts`).
- `src/sites/` — Site adapter contract (`types.ts`), registry (`registry.ts`),
  shared helpers (`document.ts`, `http.ts`), and isolated per-site modules
  (`hako`, `truyenfull`, `uukanshu`, `novel543`, `shuba69`).
- `src/epub/` — Pure EPUB 3 builder (`builder.ts`), importer (`importer.ts`),
  XML generators (`documents.ts`), config (`config.ts`), JPEG cover compression
  (`cover.ts`), structure model (`model.ts`), and filename helper
  (`filename.ts`).
- `src/background.ts` & `src/background/` — Thin MV3 service worker entrypoint
  delegating to `messages.ts`, `loaderTab.ts`, and `renderer.ts`.
- `src/content/` & `src/export/` — Plain-text conversion, chapter editor text
  helpers, and ZIP archive export.
- `tests/` — Framework-independent Node native unit tests (`node --test` +
  `--experimental-strip-types`) using `tests/register-alias.mjs`.

## Mandatory Engineering Rules

1. **Strict Site Isolation**:
   - All site-specific URL rules, DOM selectors, pagination, decoding, and HTML
     cleanup MUST live inside `src/sites/<site>/`.
   - Generic hooks, components, services, and EPUB modules must never branch on
     domains.
2. **Pure, CSS-Free EPUB 3**:
   - Navigation uses `OEBPS/nav.xhtml` (`properties="nav"`). Do NOT generate
     EPUB 2 `toc.ncx`.
   - Do NOT add `style.css` or inline `style="..."` attributes. Chapters must
     stay semantic XHTML (`<h1>`, `<p>`, `<br/>`) so e-readers handle fonts,
     margins, and themes natively.
   - `mimetype` MUST use `compression: "STORE"`; JPEG covers should also use
     `STORE`.
   - Omit empty optional metadata tags (`dc:description`, `dc:source`,
     `dc:subject`).
3. **Import Paths & Module Boundaries**:
   - Use the `~/` alias (mapped to `src/`) for internal imports across modules
     imported by tests (`tests/register-alias.mjs` resolves `~/` without `.ts`
     extensions).
   - Only place barrel `index.ts` files at feature/module boundaries (`epub`,
     `sites/*`, `services/storage`, `components/*`), NOT at generic layer
     folders (`hooks/`, `services/`, `components/`).
4. **React 19 & React Compiler Compatibility**:
   - Never mutate refs during render; keep state transitions pure and hooks
     idiomatic (`useEffectEvent` when appropriate to satisfy `exhaustive-deps`).
5. **Multilingual UI & EPUB Localization (`en`, `vi`, `zh`)**:
   - Keep all user-facing UI labels, status messages, and EPUB TOC/author
     strings in `src/i18n/locales/{en,vi,zh}.ts` (never hardcode UI strings in
     components).
   - Default UI locale follows browser language (`detectBrowserLocale`); EPUB
     `dc:language` / `nav.xhtml` TOC header defaults to the UI locale and can be
     overridden independently in `EpubOptionsCard`.
6. **Code Style & Git Conventions**:
   - Follow `.editorconfig` (UTF-8, LF, 2 spaces, max line length 80) and
     Prettier.
   - Run `pnpm format` and `pnpm check` (`pnpm test && pnpm lint && pnpm build`)
     with 0 warnings and 0 errors before finishing changes.
   - Use **Conventional Commits** (`feat`, `fix`, `refactor`, `test`, `docs`,
     `chore`, `style`).
