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
- **AI translation:** Translate individual chapters or selected chapters in batches using a separately running Novel Forge Engine backend. Original chapter text is preserved for comparison and restoration.
- **Edit history:** Stored locally in IndexedDB with support for restoring, overwriting existing entries, or deleting saved editions.
- **Ultra-lightweight EPUB 3 & ZIP export:**
  - Pure EPUB 3 (`nav.xhtml`) with zero CSS so e-readers (Kindle, Kobo, Boox, KOReader, etc.) handle typography and themes natively.
  - Configurable JPEG cover compression and resizing (or disable cover completely) and ZIP compression level (up to level 9).
  - Export selected chapters as numbered plain-text files inside a `.zip` archive.
- **Appearance:** Supports Light, Dark, and System themes.

## Installation & Usage

### From GitHub Releases (Recommended)

Download `novelforge.zip` from [GitHub Releases](https://github.com/ngcsontrh/novel-forge/releases), extract it, then open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the extracted `novelforge/` folder.

To update later, run the included updater script inside the extracted folder (checks the latest GitHub release version, and when the version matches, verifies `SHA256SUMS.txt` and replaces local files if they differ):

- **Windows:** double-click `update.bat` (or run `powershell -ExecutionPolicy Bypass -File .\update.ps1`)
- **macOS / Linux:** run `./update.sh` (pass `--check` to check without modifying files)

After updating, click **Reload** on NovelForge in `chrome://extensions`.

### Build from Source

Requirements: Node.js, `pnpm`, and a Chromium-based browser (Chrome, Edge, Brave, etc.).

```bash
pnpm install
pnpm build
```

Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the `dist/` directory.

## AI Translation

NovelForge provides the extension-side integration; the Novel Forge Engine
backend and its translation models must be installed and running separately.

1. Start a backend compatible with the Novel Forge Engine API. Example local
   backend URL: `http://127.0.0.1:5197`.
2. In NovelForge, find **AI Translation**, enter the backend URL, and click
   **Check connection**.
3. Choose the source and target languages, then select an available model that
   supports that language pair.
4. To translate one chapter, open its editor, click **Translate chapter**, and
   save the chapter. To translate several, select them and click
   **Batch translate**. Batch size is configurable (default: 5 chapters).
5. Save the edition before exporting so the translated content is included.

The original title and text remain available in the chapter editor, where you
can compare them with the translation or restore the original.

## Development Commands

```bash
pnpm dev     # Start development server
pnpm check   # Run tests, oxlint, type-check, and production build
pnpm format  # Format files with Prettier and .editorconfig
```

## License

Copyright (C) 2026 [Son Trinh](https://github.com/ngcsontrh). Licensed under the [GNU GPL v3 or later](LICENSE).
