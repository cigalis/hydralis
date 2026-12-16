# Roadmap

Implementation plan for `@cigalis/hydralis`. Each step below is **one PR** with a
Conventional Commits title, listed in dependency order.

All decisions below were approved by the maintainer on 2026-12-16.

## Decisions

| Topic              | Decision                                                                                                                                                                                                                                                                                                                                                                   | Status |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Runtimes           | Browsers and server runtimes (Node, Deno, Bun, SSR frameworks). A CI smoke test covers each.                                                                                                                                                                                                                                                                               | ✅     |
| Language target    | ES2022, ESM only.                                                                                                                                                                                                                                                                                                                                                          | ✅     |
| Node               | `engines: ">=26"` (current Active LTS, supported until 2029-04-30). CI and publishing use Node 26. Browsers are unaffected: the build targets ES2022.                                                                                                                                                                                                                      | ✅     |
| API target         | API Platform 5.x. Formats: JSON-LD/Hydra first, plain JSON second (see limits below).                                                                                                                                                                                                                                                                                      | ✅     |
| Plain JSON limits  | In `json` format, API Platform returns items without `@id` and collections as bare arrays, with no total and no links. So in `json` mode: there are no IRIs (use ids and path templates), page pagination guesses the end (a page shorter than `itemsPerPage`), and cursor pagination is not available. IRI-based features fail with a typed error instead of misbehaving. | ✅     |
| Package layout     | One package with subpath exports (`/axios`, `/ky`, `/ofetch`, `/tanstack`, `/testing`). Third-party libraries are optional peer dependencies. The codegen CLI is a separate Node-only entry that the main export never imports.                                                                                                                                            | ✅     |
| Framework adapters | None in v0. Everything is framework-agnostic.                                                                                                                                                                                                                                                                                                                              | ✅     |
| Mercure            | Out of scope for now.                                                                                                                                                                                                                                                                                                                                                      | ✅     |
| Runtime discovery  | None. "Discovery" happens at codegen time only.                                                                                                                                                                                                                                                                                                                            | ✅     |
| Package manager    | pnpm 12, pinned to an exact version (`packageManager: "pnpm@12.29.0"`). Root package = library; `docs/` = workspace package.                                                                                                                                                                                                                                               | ✅     |
| Build              | tsdown (`platform: 'neutral'`, `target: 'es2022'`, `dts`, generated `exports`, built-in publint + attw `esm-only`).                                                                                                                                                                                                                                                        | ✅     |
| Lint / format      | oxlint (type-aware, with `oxlint-tsgolint`) + oxfmt. Exact versions are pinned, because oxfmt is beta and tsdown is pre-1.0.                                                                                                                                                                                                                                               | ✅     |
| Tests              | Vitest. Integration tests run against a demo API Platform 5 app in `tests/api/`.                                                                                                                                                                                                                                                                                           | ✅     |
| Releases           | release-please (`googleapis/release-please-action@v5`), tags `vX.Y.Z`.                                                                                                                                                                                                                                                                                                     | ✅     |
| Versioning         | Stay on `0.x` with `bump-minor-pre-major: true`, so `!` bumps Y. From `1.0.0`, standard semver applies (breaking → X). release-please has no "breaking → minor" option after 1.0, and doing it would push breaking changes to users on `^1.x`.                                                                                                                             | ✅     |
| `feat` on 0.x      | `bump-patch-for-minor-pre-major: true`: `feat` bumps Z and `!` bumps Y. Without it, `feat` and `!` both bump Y.                                                                                                                                                                                                                                                            | ✅     |
| Publishing         | npm trusted publishing (OIDC) from GitHub Actions, with provenance.                                                                                                                                                                                                                                                                                                        | ✅     |
| Type generation    | In-house `hydralis generate`: shapes from the OpenAPI 3.2 export, relation targets from Hydra `docs.jsonld`.                                                                                                                                                                                                                                                               | ✅     |
| Filters            | Generated filter types use the **exact OpenAPI parameter names** (`'order[title]'`, `'price[gt]'`, `'tags[]'`). A typed builder on top produces those keys. The filter catalogue is not hard-coded.                                                                                                                                                                        | ✅     |
| `Item<T>` shape    | Keep the wire shape: `Item<T> = T & { '@id': Iri<T>; '@type': string; '@context'?: ... }`. No conversion at runtime.                                                                                                                                                                                                                                                       | ✅     |
| Docs               | VitePress site in `docs/`, set up early. Every feature PR updates it.                                                                                                                                                                                                                                                                                                      | ✅     |

### Why not `@openapitools/openapi-generator-cli` for types

- It needs a JVM (JDK ≥ 11) or Docker.
- Its `typescript-fetch` generator doesn't support `allOf`/`anyOf`/`oneOf`. Every API Platform JSON-LD schema is an `allOf`.
- Its released version (7.28) can't parse OpenAPI 3.2, which is API Platform 5's default output. API Platform's only alternative, the `spec_version=3.0.0` export, drops HTTP `QUERY` operations.
- It generates a full HTTP client, which would compete with hydralis.

The other options don't fit either:

- `openapi-typescript` will get no more updates (announced 2026-09-19; last release 7.13.0 in 2026-02).
- `@hey-api/openapi-ts` is pre-1.0, needs Node ≥ 22.18, and doesn't support OAS 3.2 yet.

All of them would also need an API Platform–specific pre-transform: unwrap `HydraItemBaseSchema & {…}`, type IRIs, and name types by operation. Once that exists, printing TypeScript from the remaining JSON Schema subset is small.

### Why OpenAPI + Hydra, not Hydra alone

- **Hydra `docs.jsonld`** has no nullability, no enum values and no per-serialization-group shapes.
- **OpenAPI** has all three. But an IRI relation in OpenAPI is just `{type: string, format: iri-reference}`, with no target class.
- **Hydra's `property.range`** provides that target.

## API Platform 5 facts the runtime must respect

These come from API Platform core v5.0.14 source and tests.

- **Hydra prefix.**
  - `hydra_prefix` defaults to `false`, giving unprefixed keys: `member`, `totalItems`, `view`, `search`.
  - Operations can override it, so the client accepts both `member` and `hydra:member`, and the same for every Hydra key.
- **Collections.**
  - Fields: `member`, `totalItems`, `view` and `search`.
  - `totalItems` is missing with partial pagination.
  - `view` holds `@id`, `first`, `last`, `previous` and `next`. It is missing on a single unfiltered page.
  - `search` is an `IriTemplate`.
- **Page pagination.**
  - Parameters: `page`, `itemsPerPage`, `pagination` and `partial`.
  - The last three only work if the server allows client control.
  - The server can rename all four.
  - The default page size is 30.
- **Partial pagination.**
  - No `totalItems`, no `first`/`last`.
  - `next` is a heuristic (it appears when the page is full), so following it can return an empty page.
- **Cursor pagination.**
  - `next` and `previous` are **always** present on a non-empty page.
  - Treat them as opaque IRIs and stop on an empty `member`.
- **Plain `json` collections.** A bare array with no pagination metadata (no total, links or headers).
- **Errors.**
  - **Format:** RFC 7807. A failed `application/ld+json` request gets `content-type: application/problem+json` with a JSON-LD body, so detect errors by status and body, not by content type.
  - **422 body:** `violations[]`, each with `propertyPath`, `message`, `code`, and optional `hint` and `payload`.
  - **Status codes:**
    - 400: deserialization errors, including unconstrained enum values since 5.0.
    - 404, 405.
    - 409: optimistic lock.
    - 415: wrong content type.
    - 422: validation, constrained type errors, unique constraint, invalid sort values. Invalid date filter values also return 422 from 5.1.
- **Writes.**
  - PATCH must send `application/merge-patch+json`; anything else returns 415.
  - PUT is not a default operation. When enabled, it is a full replacement (`standard_put`).
  - Default operations: Get, GetCollection, Post, Patch, Delete.
- **Filters.**
  - **Deprecated:** since 4.4, removed in 6.0:
    - `SearchFilter`, `OrderFilter`, `BooleanFilter`, `NumericFilter`
    - `BackedEnumFilter`, `AbstractFilter`
    - `#[ApiFilter]`, `Operation::$filters`
    - `RangeFilter` (since 5.0, replaced by `ComparisonFilter`)
  - **Key point:** with `#[QueryParameter]` the server chooses the keys, so the real contract is in OpenAPI `parameters`.
  - **Common syntaxes:**
    - `field=v`
    - `field[]=a&field[]=b`
    - `order[field]=asc|desc` (case-insensitive; other values return 422)
    - `field[gt|gte|lt|lte|ne]=v`
    - `field[between]=a..b` (numeric only)
    - `field[after|before|strictly_after|strictly_before]=date`
    - `exists[field]=true|false`
    - `a.b=v` for nested properties
- **OpenAPI.**
  - API Platform 5 exports OpenAPI **3.2.0**, through `/docs.jsonopenapi` or `bin/console api:openapi:export`.
  - Output schemas are `allOf: [HydraItemBaseSchema | HydraItemBaseSchemaWithoutId, {...}]`.
  - Collection wrappers are `HydraCollectionBaseSchema` and `HydraCollectionBaseSchemaNoPagination`.
  - Input schemas use the plain `json` format.
  - PATCH bodies use a separate `*.jsonMergePatch` schema with no `required`.
  - Schema names depend on shortName, groups and settings, so never parse them. Resolve types from `paths`.

### Observed on the demo API (API Platform 5.0.14)

- **Null fields are omitted** (`skip_null_values`): a nullable field may be missing, not only `null`.
- **`view`** is present on any filtered page, even a single empty one (then only `@id` and `@type`). It is absent on an unfiltered single page and with `pagination=false`.
- **Cursor links** are computed for the resource's declared order, whatever the request's `order`. `next`/`previous` also appear on empty pages. `previous` jumps back to the first page, not one page back. Iterate forward in the declared order and stop on an empty page.
- **The Hydra `search` template disagrees with OpenAPI `parameters`**: it lists bare `price`, `publishedAt`, without operator suffixes or `[]` variants. OpenAPI has the real keys, so codegen reads OpenAPI.
- **`ExactFilter` parameters have no `enum`** in OpenAPI, even on a backed-enum property.
- **Invalid date filter values are ignored** (200) on 5.0; they return 422 from 5.1.
- The OpenAPI export does not include plain Symfony controllers (such as an upload presign endpoint).

## Steps

### 0. `chore: set up repository rules`

- `AGENTS.md` and the PR title check workflow.
- Squash-merge-only on GitHub (done): the commit title is the PR title and the commit body is the PR description. A `BREAKING CHANGE:` footer in the PR description therefore reaches the changelog.
- This roadmap.
- Seed fixtures from the public API Platform demo (`tests/fixtures/api-platform-demo/`).

### 1. `build: scaffold the TypeScript toolchain`

- `package.json`:
  - `"type": "module"`
  - `engines`
  - exact `packageManager`
  - `sideEffects: false`
  - `files`, `license`, `repository`
- `tsconfig.json`:
  - `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`
  - `verbatimModuleSyntax`
  - `moduleResolution: bundler`
  - lib ES2022 + DOM
- `tsdown.config.ts` as decided. Entries are added by later steps.
- `.oxlintrc.json` (type-aware; `oxlint-tsgolint` dev dependency) and `.oxfmtrc.json` (`sortImports` on).
- `vitest.config.ts`.
- Scripts: `build`, `test`, `lint`, `fmt`, `fmt:check`, `typecheck`.
- CI on Node 26 runs install, `fmt:check`, `lint`, `typecheck`, `test` and `build` (publint + attw). A smoke test imports the built package in Node, Deno and Bun.
- Add a "Tooling" section to `AGENTS.md`: the commands and the Node range.

### 2. `ci: add release-please and npm publishing`

- `release-please-config.json`:
  - `release-type: node`
  - `bump-minor-pre-major: true`
  - `bump-patch-for-minor-pre-major` as decided
  - `include-component-in-tag: false`
  - `extra-files: ["src/index.ts"]`, so the `// x-release-please-version` marker keeps `VERSION` in sync
  - changelog sections
- `.release-please-manifest.json` starting at `0.0.0`.
- `release.yml`:
  1. Run release-please-action@v5.
  2. If a release was created, on Node 26 with `id-token: write`: install, test and build, then `npm publish` (npm handles OIDC natively).
- `CONTRIBUTING.md` documents the manual steps for the maintainer:
  1. The first publish is manual, because trusted publishing requires the package to exist.
  2. Register the trusted publisher on npmjs.com, pointing at `release.yml`. **Tick "allow npm publish".** The first trusted publish must happen within 2 days.
  3. Enable "require 2FA and disallow tokens".

### 3. `docs: add the VitePress documentation site`

- `pnpm-workspace.yaml` (root + `docs`), and a `docs/` workspace with a getting-started page and an API Platform 5 cheat sheet (the facts above).
- Deployed to GitHub Pages by CI. The README links to it.
- From here on, each feature PR adds or updates its own page.

### 4. `test: add an API Platform 5 demo app for integration tests`

- `tests/api/`: Symfony + API Platform **5.0.x**, pinned by a committed `composer.lock`.
- Docker Compose: PHP and Garage (single node) with a public endpoint reachable from the test runner, because presigned URLs are signed for one host. The database is SQLite inside the PHP container, so there is no database service.
- Object storage is [Garage](https://garagehq.deuxfleurs.fr) (MinIO is deprecated). `garage server --single-node --default-bucket` sets up the layout, the key and the bucket at startup.
- API Platform has no multipart decoder: the app adds a small one, as API Platform's upload docs suggest. VichUploader 3.0 works with Symfony 8.2 once its Twig integration is turned off.
- Resources must cover:
  - relations: IRI and embedded
  - nullable fields, enums and dates
  - separate item, collection and write groups
  - pagination: page, partial and cursor
  - filters: `QueryParameter` filters of every kind listed above
  - validation (422)
  - uploads: a VichUploader endpoint and a presigned-S3-URL endpoint
- A CI job boots the app, runs the integration tests, and exports `openapi.json` and `docs.jsonld`.
- **Golden fixtures:**
  - The export is the authoritative golden fixture source.
  - The public-demo fixtures from step 0 stay as a second real-world case.
- Unit tests elsewhere never need Docker.

### 5. `feat(core): add JSON-LD types and the resource map contract`

- Types:
  - `Iri<T>`: a branded string
  - `Ref<T> = Iri<T> | Item<T>`
  - `Item<T>`
  - `Collection<T>`: `member`, `totalItems?`, `view?`, `search?`
  - `HydraView`
- A normalizer that reads both prefixed and unprefixed Hydra keys.
- Helpers: `isIri`, `iriOf(ref)`, `isEmbedded(ref)`.
- **`ResourceMap` contract.** Maps a path to:
  - the `item`, `list`, `write` and `patch` types
  - the item path template
  - the filter types
  - the operations it supports

  The contract is hand-writable. Step 11 only generates values that fit it, so steps 6–10 can type and test against hand-written maps.

### 6. `feat(core): add typed errors`

- Error classes:
  - `HydralisError` (base)
  - `HttpError` (status, problem details, raw text)
  - `ValidationError` (422; `violations`, `violationsByField()`)
  - `NetworkError`
  - `TimeoutError`
  - `UnsupportedInFormatError` (IRI-only feature used in `json` mode)
- Type guards alongside the classes, because `instanceof` is fragile across realms.
- Acceptance:
  - An HTML or empty error body (proxy 502) becomes an `HttpError` with the raw text.
  - `problem+json` bodies are parsed with and without `@*` keys and the Hydra prefix.
  - `violationsByField()` handles nested and indexed paths (`items[0].name`).

### 7. `feat(core): add the client, the fetch transport and interceptors`

- **`Transport` contract**, final from the start so later adapters don't break it:
  - Request: method, URL, headers, body (JSON, `FormData` with no manual `Content-Type`, `Blob`/`File`), `signal`, optional `onUploadProgress`.
  - Response: status, headers, body as JSON, text or empty (204).
- `fetchTransport()` by default, with an injectable `fetch`.
- `createClient({ baseUrl, transport, format: 'jsonld' | 'json', interceptors, pagination: { names } })`.
- **Interceptors:**
  - Request and response interceptors, async and ordered.
  - Authentication goes through interceptors; there are no auth helpers.
  - A per-request `skipInterceptors` flag (needed for the S3 `PUT`).
- **Signals and timeout:** the user's `AbortSignal` is combined with the timeout through `AbortSignal.any`. `TimeoutError` stays distinct from a user abort.
- **Retry:**
  - Idempotent methods only.
  - Retries on network errors, 429 and 503; honors `Retry-After`.
  - Backoff with a cap.
  - Never retries other 4xx, and never replays a non-replayable body (stream).
- **Content negotiation:** `Accept` header per format; `merge-patch+json` for PATCH.
- **IRIs:** canonical form is path-absolute (`/books/1`). The client resolves IRIs against `baseUrl` for requests and strips the origin for keys.
- An internal `mockTransport` for unit tests. Step 16 exports it.
- A browser smoke test (Vitest browser mode) runs the fetch transport in a real browser. It lands here rather than in step 1, because there is no browser-facing code before this step.

### 8. `feat(core): add resource CRUD`

- `client.resource(map, path)`:
  - `get(iri | id)`: ids use the item path template
  - `list(query?)`
  - `create(body)` (POST)
  - `update(iri | id, patch)` (PATCH, merge-patch)
  - `replace(iri | id, body)` (PUT)
  - `delete(iri | id)`
- Typed by the `ResourceMap`. Works in `json` mode through ids.

### 9. `feat(core): add pagination`

- Parameter names are client options, because the server can rename them.
- **Page-based:** `page`, `itemsPerPage`, `pagination`, `partial`, plus `first`/`last`/`next`/`previous` helpers.
- **Cursor-based:** follow `view.next`/`view.previous` as opaque IRIs.
- Iteration: `for await (const item of client.paginate(...))`, and the same per page.
- Acceptance tests:
  - no `view` means a single page
  - partial pagination stops on an empty page
  - cursor pagination stops on an empty `member` even when `next` is present
  - `json` mode stops on a short page, and cursor mode throws `UnsupportedInFormatError`

### 10. `feat(core): add filter serialization and the query builder`

- **Serializer:** turns a flat query object keyed by exact parameter names (`{ 'order[title]': 'asc', 'price[gt]': 10, 'tags[]': ['a', 'b'] }`) into a query string. It handles arrays, dates (ISO), booleans, `between` (`a..b`) and nested `a.b`.
- **Typed builder** on top, constrained by the resource's filter types, for example `q.order('title', 'asc').gt('price', 10)`. Each call produces those exact keys.
- **Escape hatch:** raw parameters.
- **Acceptance:** a round-trip test over every filter parameter in the fixtures' OpenAPI. The builder and the serializer must produce exactly the parameter names the server declares.

### 11. `feat(codegen): add the hydralis generate CLI`

- **Entry points:** `bin: hydralis`, a Node-only entry that the main bundle cannot reach.
- **Command:** `hydralis generate --openapi <url|file> --hydra <url|file> --out src/api.gen.ts`.
- **Pipeline:**
  1. Load both documents, accepting prefixed and unprefixed Hydra keys.
  2. Map relation targets from Hydra `property.range` and `owl:maxCardinality`.
  3. Walk `paths` and resolve, for each resource:
     - the **item** type (get response)
     - the **list** type (getCollection member)
     - the **write** type (post / put requestBody)
     - the **patch** type (`.jsonMergePatch`, all optional)
     - the item path template
  4. Unwrap `HydraItemBaseSchema`, `HydraItemBaseSchemaWithoutId`, `HydraCollectionBaseSchema` and `HydraCollectionBaseSchemaNoPagination`.
  5. Convert:
     - nullable → `T | null`
     - enums → literal unions
     - `date-time` → `string`
     - an IRI relation → `Iri<Target>` (plain `Iri` when Hydra gives no target)
     - an embedded relation → `Item<Referenced>`
  6. Emit plain types, a `ResourceMap` value, and filter types keyed by the exact OpenAPI parameter names.
- **Acceptance:**
  - The output typechecks under the step-1 strict tsconfig.
  - The output is deterministic (stable ordering).
  - It matches golden files built from both fixture sets.
- No runtime dependency. Could be split into two PRs: shapes first, then the resource map and filters.

### 12. `feat(adapters): add axios, ky and ofetch transports`

- Subpaths `@cigalis/hydralis/axios`, `/ky` and `/ofetch`.
- Each adapter takes the user's own instance, e.g. `axiosTransport(instance)`. Optional peer dependencies.
- Each adapter implements the full `Transport` contract: error normalization, abort, timeout, and upload progress where the library supports it.
- A shared contract test suite runs against every transport, including `fetch`.

### 13. `feat(tanstack): add TanStack Query integration`

- Subpath `@cigalis/hydralis/tanstack`. Type-only import of `@tanstack/query-core`, so no runtime dependency.
- A query key factory: `[resourcePath, canonicalIri | 'list', normalizedQuery]`.
- Options builders:
  - `queryOptions` for items and collections
  - `infiniteQueryOptions` for page and cursor pagination
  - `mutationOptions` for create, update, replace and delete
- Mutations use the user's own `QueryClient`, passed by reference.
- **Invalidation rules:**
  - create, update and replace invalidate the item (or set it from the response) and every list of the resource
  - delete removes the item query and invalidates the lists
  - copies embedded in other resources are not invalidated (documented)
- Tested with a real `QueryClient`. In `json` mode, keys use ids.

### 14. `feat(validation): add optional runtime validation`

- Any [Standard Schema](https://standardschema.dev) validator (Zod, Valibot, ArkType) can be attached per resource. Hydralis depends on none of them.
- Validates responses, and optionally request bodies. Failures throw a typed error.

### 15. `feat(upload): add multipart and S3 presigned uploads`

- **Multipart:** a `FormData` builder for VichUploader-style endpoints.
- **S3 presigned flow:**
  1. Ask the backend for a presigned URL. The endpoint and the response mapping are configurable.
  2. `PUT` the file to S3 with the signed `Content-Type`, using `skipInterceptors`.
  3. Optionally confirm to the backend.
- **Upload progress:** only through transports that support it (axios, XHR). `fetch` has none.
- The exact backend contract is defined with the step-4 demo endpoint.

### 16. `feat(testing): add testing helpers`

- Subpath `@cigalis/hydralis/testing`.
- Exports `mockTransport` (route handlers).
- Builders for:
  - Hydra items
  - collections (every pagination mode, prefixed or not)
  - problem errors and violations

### Milestones

| Version | Steps                                                      |
| ------- | ---------------------------------------------------------- |
| 0.1.0   | 1–10: usable core with `fetch` and hand-written types      |
| 0.2.0   | 11: codegen                                                |
| 0.3.0   | 12–13: transports and TanStack Query                       |
| 0.4.0   | 14–16: validation, uploads, testing helpers                |
| 1.0.0   | API frozen after real-world use; standard semver from here |

## Later (not planned)

- Mercure real-time updates.
- Framework adapters (`useMercure`, form violation binding).
- SWR, RTK Query and Pinia Colada integrations.
- Other formats (JSON:API, HAL).
- Generating Zod/Valibot schemas from OpenAPI.
