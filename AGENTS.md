# AGENTS.md

Rules for anyone (human or AI agent) contributing to `@cigalis/hydralis`.

## Project

`@cigalis/hydralis` is a framework-agnostic TypeScript library for consuming
[API Platform](https://api-platform.com) REST APIs that speak JSON-LD + Hydra.
It is published on npm and licensed under Apache-2.0.

## Language

This is an open-source project. Everything written in the repository is in
**English**: code, comments, README, docs, commit messages, PR titles and
descriptions, issues, changelog.

In prose, the library's name is **Hydralis**, capitalized. Lowercase
`hydralis` is only for the logo wordmark and for code (`@cigalis/hydralis`,
the `hydralis` CLI).

## Agent instructions

- Agent rules live in this file, `AGENTS.md`.
- `skills/hydralis/SKILL.md` is the skill shipped to the library's users
  (`npx skills add cigalis/hydralis`), not a rule for contributors. Update it
  when a change makes one of its examples or rules wrong.
- Do **not** create `CLAUDE.md` or any other agent-specific instruction file
  (`.cursorrules`, `GEMINI.md`, `copilot-instructions.md`, ...). Add rules here.

## Commits

Commits follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<optional scope>): <description>

[optional body]

[optional footer(s)]
```

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`,
  `ci`, `chore`, `revert`.
- Description: imperative mood, lowercase, no trailing period.
- Breaking changes: `!` after the type/scope (`feat!: ...`) and a
  `BREAKING CHANGE:` footer explaining the migration.
- No AI attribution trailers (`Co-Authored-By: <AI>`, "Generated with ...").

## Pull requests

- PR titles follow Conventional Commits too (same format as commits); CI checks it.
- PRs are merged with **squash merge only**. The PR title becomes the commit
  on `main`, so it must describe the whole change.
- Keep one concern per PR. Describe what changed and why in the description.
- Never commit directly to `main`.

## Tooling

- Node `>=26` and pnpm (exact version pinned in `package.json` `packageManager`).
- Dev dependencies are pinned to exact versions (`pnpm add -D --save-exact`).
- Commands:
  - `pnpm install`
  - `pnpm fmt` / `pnpm fmt:check`: oxfmt
  - `pnpm lint`: oxlint, type-aware
  - `pnpm typecheck`: `tsc --noEmit`
  - `pnpm test`: Vitest
  - `pnpm build`: tsdown, which also runs publint and attw (`esm-only`)
  - `pnpm test:integration`: Vitest against the Docker demo API in `tests/api/` (see its README)
  - `pnpm api:export`: refresh the golden fixtures in `tests/fixtures/api/` from the running demo API
- Run `fmt:check`, `lint`, `typecheck`, `test` and `build` before opening a PR; CI runs the same.
- `pnpm test` must never need Docker: integration tests live in `tests/integration/` only.
- Library code under `src/` must stay runtime-neutral: no Node built-ins (`node:*`) outside the codegen CLI entry.
