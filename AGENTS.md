# AGENTS.md — NovelForge

Chrome Manifest V3 extension that converts web novels (or existing `.epub`
files) into ultra-lightweight **EPUB 3** ebooks (CSS-free, e-reader-friendly) or
plain-text **ZIP** archives.

## Source of Truth

- **Architecture & coding rules**:
  [.agents/rules/architecture-and-conventions.md](.agents/rules/architecture-and-conventions.md)
- **Project skills (runbooks)**:
  - [.agents/skills/add-site-adapter/SKILL.md](.agents/skills/add-site-adapter/SKILL.md)
    — adding a web novel site adapter, permissions, and tests
  - [.agents/skills/epub-pipeline/SKILL.md](.agents/skills/epub-pipeline/SKILL.md)
    — modifying EPUB 3 packaging, metadata, or cover compression
  - [.agents/skills/verify-and-ship/SKILL.md](.agents/skills/verify-and-ship/SKILL.md)
    — formatting, validation suite, and Conventional Commits

## Quick Commands

```bash
# Format all files with Prettier (.editorconfig)
pnpm format

# Full verification harness (Node unit tests, Oxlint, tsc -b, Vite build)
pnpm check
```

## Non-Negotiable Invariants

- **Site isolation**: keep all site-specific URL rules, selectors, decoding, and
  HTML cleanup inside `src/sites/<site>/`; never branch on domains in generic
  hooks, services, components, or EPUB modules.
- **Pure, CSS-free EPUB 3**: use `nav.xhtml` only (no `toc.ncx`), zero CSS
  (`style.css` or inline `style`), `STORE` compression for `mimetype` and JPEG
  covers, and omit empty optional metadata tags.
- **Clean module boundaries**: keep hooks, services, storage repositories,
  background modules, and UI feature components single-responsibility; only use
  barrel `index.ts` files at feature/module boundaries.
- **Test-safe `~/` imports**: use `~/` internal imports in modules loaded by
  Node tests (`tests/register-alias.mjs`).
- **React Compiler & Lint hygiene**: never mutate refs during render; `pnpm lint`
  must pass with 0 warnings and 0 errors.
- **Multilingual UI (`en`, `vi`, `zh`)**: keep all user-facing UI text and EPUB
  localization strings in `src/i18n/locales/{en,vi,zh}.ts` via `useI18n()` /
  `getTranslations()`.
- **Conventional Commits**: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`,
  `style`.
