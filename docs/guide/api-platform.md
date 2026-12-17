---
description: 'API Platform 5 cheat sheet: the JSON-LD, Hydra, pagination, filter and error formats Hydralis relies on, checked against the source.'
---

# API Platform 5 cheat sheet

What Hydralis relies on, checked against API Platform core v5.0.14 source and tests.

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
