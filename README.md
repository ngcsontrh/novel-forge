# NovelForge

**English** | [Tiếng Việt](README.vi.md) | [简体中文](README.zh.md)

A Chrome extension that converts web novels into ultra-lightweight **EPUB 3** ebooks (CSS-free, optimized for e-readers) or plain-text **ZIP** archives.

## Supported Sources

| Source        | Domains                             |
| ------------- | ----------------------------------- |
| Hako / DocLN  | `ln.hako.vn`, `docln.sbs`           |
| TruyenFull    | `truyenfull.live`                   |
| UU看書        | `uukanshu.cc`                       |
| Novel543      | `novel543.com`                      |
| 69書吧        | `69shuba.com`                       |
| Existing EPUB | Import local `.epub` files directly |

## Features

- **Flexible crawling:** Extracts book metadata, volumes, and chapters with configurable fixed and random request delays, plus pause/resume support when verification is required.
- **Full editing:** Edit book title, author, description, tags, and cover; select chapters by volume; edit chapter content or delete chapters directly.
- **Edit history:** Stored locally in IndexedDB with support for restoring, overwriting existing entries, or deleting saved editions.
- **Ultra-lightweight EPUB 3 & ZIP export:**
  - Pure EPUB 3 (`nav.xhtml`) with zero CSS so e-readers (Kindle, Kobo, Boox, KOReader, etc.) handle typography and themes natively.
  - Configurable JPEG cover compression and resizing (or disable cover completely) and ZIP compression level (up to level 9).
  - Export selected chapters as numbered plain-text files inside a `.zip` archive.
- **Appearance:** Supports Light, Dark, and System themes.

## Installation & Usage

Requirements: Node.js, `pnpm`, and a Chromium-based browser (Chrome, Edge, Brave, etc.).

```bash
pnpm install
pnpm build
```

Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the `dist/` directory.

## Development Commands

```bash
pnpm dev     # Start development server
pnpm check   # Run tests, oxlint, type-check, and production build
pnpm format  # Format files with Prettier and .editorconfig
```

## License

Copyright (C) 2026 [Son Trinh](https://github.com/ngcsontrh). Licensed under the [GNU GPL v3 or later](LICENSE).
