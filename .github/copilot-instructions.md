# GitHub Copilot Instructions — NovelForge

Follow the full project rules in [AGENTS.md](../AGENTS.md) and
[.agents/rules/architecture-and-conventions.md](../.agents/rules/architecture-and-conventions.md).

## Key Constraints

- **Stack**: React 19 (React Compiler), TypeScript, Vite 8, `@crxjs/vite-plugin`
  (Chrome MV3), JSZip, Node native test runner, Oxlint, Prettier.
- **Site isolation**: Keep all site-specific scraping/parsing inside
  `src/sites/<site>/`; never branch on domains elsewhere.
- **Pure EPUB 3**: `nav.xhtml` only (no `toc.ncx`), zero CSS, `STORE` for
  `mimetype` and JPEG covers, omit empty optional metadata tags.
- **Imports & barrels**: Use `~/` imports for modules imported by tests; place
  `index.ts` barrels only at feature/module boundaries (`epub`, `sites/*`,
  `services/storage`, `components/*`).
- **Multilingual UI**: Add all user-facing strings to
  `src/i18n/locales/{en,vi,zh}.ts` and consume them via `useI18n()` /
  `getTranslations()`.
- **Verification**: Run `pnpm format` and `pnpm check` (`pnpm test`, `pnpm lint`,
  `pnpm build`) with 0 warnings and 0 errors.
