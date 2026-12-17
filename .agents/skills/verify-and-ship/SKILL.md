---
name: verify-and-ship
description: >-
  Format code, run the full NovelForge validation suite (tests, lint, typecheck,
  build), and create clean atomic Conventional Commits.
---

# Verify and Ship

Run this checklist before finishing a task or creating commits.

## 1. Format & Validate

```bash
pnpm format
pnpm check
```

Confirm:

- Prettier reports no formatting drift (`.editorconfig` rules applied).
- `pnpm test` passes 100% of Node unit tests.
- `pnpm lint` (`oxlint`) reports **0 warnings and 0 errors**.
- `pnpm build` (`tsc -b && vite build`) succeeds and updates `dist/`.

## 2. Commit Hygiene

- Inspect `git status` and `git diff --stat`.
- Split unrelated concerns into atomic commits using **Conventional Commits**:
  - `feat:` new user-facing capability
  - `fix:` bug fix
  - `refactor:` structural change without behavior change
  - `docs:` README or documentation updates
  - `chore:` tooling, config, dependencies
  - `test:` test-only additions or fixes
- Husky enforces `lint-staged` (`prettier --check`) on commit and `pnpm check`
  on push — do not bypass hooks unless explicitly instructed by the user.
