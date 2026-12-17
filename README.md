# Hydralis

Framework-agnostic TypeScript client for [API Platform](https://api-platform.com)
JSON-LD/Hydra APIs.

> **Status:** under active development, not published yet. See the
> [roadmap](ROADMAP.md).

- Typed `Item<T>` and `Collection<T>`, with page and cursor pagination.
- Typed filters and typed errors (validation violations included).
- Types generated from your API's OpenAPI and Hydra documentation (`hydralis generate`).
- Works with `fetch`, axios, ky or ofetch, and with TanStack Query.
- ESM only. Browsers (ES2022), Node.js 26+, Deno and Bun.

## Documentation

https://cigalis.github.io/hydralis/

## Agent skill

Teach your coding agent (Claude Code, Codex, Cursor...) to use Hydralis:

```sh
npx skills add cigalis/hydralis
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md).

## License

[Apache-2.0](LICENSE)
