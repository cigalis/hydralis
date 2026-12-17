---
name: hydralis
description: Hydralis (`@cigalis/hydralis`), the TypeScript client for API Platform JSON-LD/Hydra APIs. Use when code imports `@cigalis/hydralis`, or calls an API Platform API from TypeScript (client setup, resources and CRUD, filters, pagination, errors, uploads, TanStack Query, `hydralis generate`, tests).
---

# Hydralis

Hydralis wraps an API Platform API in typed **resources**: one `defineResource()` per endpoint, carrying the item, list, write, patch and filter types, and the operations the API exposes. Everything else (CRUD, pagination, TanStack Query, validation) hangs off a resource.

Exact signatures live in the installed types: `node_modules/@cigalis/hydralis/dist/*.d.ts`. The guide pages below hold the details; this file holds the path through them and the traps.

## Setting up a project

1. **Generate the resources**, unless the API is not reachable at dev time:

   ```sh
   npx hydralis generate \
     --openapi https://localhost/docs.jsonopenapi \
     --hydra https://localhost/docs.jsonld \
     --out src/api.gen.ts
   ```

   Both flags also take a file (`bin/console api:openapi:export`). Commit the output and regenerate it when the API changes; the file is never edited by hand. Hand-written resources follow the shape in [Items, collections and resources](https://cigalis.github.io/hydralis/guide/types#resources), with an `operations` type matching what the API really exposes, and `path`/`itemPath` including any route prefix (`/api/books`).

2. **Create one client** and share it:

   ```ts
   import { createClient } from '@cigalis/hydralis'

   export const client = createClient({
     baseUrl: 'https://api.example.com', // origin only: IRIs already carry any route prefix
     interceptors: {
       request: [
         (request) => {
           request.headers.set('authorization', `Bearer ${getToken()}`)
           return request
         },
       ],
     },
   })
   ```

   Authentication is always a request interceptor: there is no auth option. To reuse an existing axios, ky or ofetch instance, pass `transport: axiosTransport(instance)` with `import { axiosTransport } from '@cigalis/hydralis/axios'` (likewise `kyTransport` from `/ky`, `ofetchTransport` from `/ofetch`).

3. **Bind resources** with `client.resource(books)` and call `get`, `list`, `create`, `update`, `replace`, `delete`, `pages`, `items`.

The setup is done when the generated file compiles, and a `get` or `list` call type-checks against it.

## Rules

- **Ids and IRIs.** Methods take a numeric/string id or the item's `@id`; prefer passing `item['@id']` you already hold. A URL on another origin than `baseUrl` throws.
- **PATCH is `update()`**, a merge patch: send only the changed fields. `replace()` is a PUT full replacement and exists only when the API enables `Put`. A method missing from the resource's `operations` does not compile; that means the API does not expose it.
- **Nullable fields may be absent**, not only `null` (API Platform skips null values): read them as optional.
- **Relations** are generated as `Iri<T>` or an inline `Item<{ ... }>` (embedded); hand-written types use `Ref<T>` when either can appear. Use `iriOf(ref)` and `isEmbedded(ref)` rather than checking `typeof`.
- **Filters** use the API's exact keys (`'order[title]'`, `'genre[]'`, `'price[between]'`) and Hydralis serializes arrays, dates and ranges. `query(resource)` builds the same object with type checks per filter. Nested objects (`{ order: { title: 'asc' } }`) only type-check on resources without a `filters` type.
- **Every page**: iterate `pages()` or `items()`; they follow `view.next` and stop on a missing or repeated `next` link, or an empty page. Hand-rolled `page + 1` loops miss the end with partial and cursor pagination. For cursor pagination, pass `{ mode: 'cursor' }` and keep the resource's declared order.
- **Errors**: catch with the guards (`isValidationError`, `isHttpError`, `isNetworkError`, `isTimeoutError`, `isSchemaError`), not `instanceof`. Map a 422 onto a form with `error.violationsByField()`; whole-object violations sit under the `''` key. A cancelled request (your `signal`, a TanStack unmount) throws the native `AbortError` (`error.name === 'AbortError'`); `isTimeoutError` covers only `timeout`.
- **Retries** (`retry`) cover `GET`, `HEAD`, `OPTIONS`, `PUT` and `DELETE` only, on network errors, 429 and 503. `create()` and `update()` are never retried.
- **Nested paths** (`/books/{bookId}/reviews`): the client only fills `{id}`, so bind `client.resource({ ...booksReviews, path: '/books/1/reviews', itemPath: '/books/1/reviews/{id}' })`, or pass the item's `@id` to item methods.
- **Uploads**: `create(toFormData({ file, ... }))` for multipart, `presignedUpload(client, file, { presign })` for S3-style storage. `onUploadProgress` needs the axios transport, or ky where the runtime supports request streams; `fetch` and ofetch never report progress.
- **Plain `json` format** (`format: 'json'`) drops `@id`, links and totals: `iriOf()` on an embedded object and cursor pagination throw `UnsupportedInFormatError`. Keep the default `jsonld` unless the API only speaks JSON.
- **TanStack Query**: wrap the bound resource, `resourceQueries(client.resource(books))` from `@cigalis/hydralis/tanstack`, and pass the `QueryClient` to mutation builders. When overriding a builder's `onSuccess`, call the original: it updates the item cache and invalidates lists. Invalidate through `books.keys.*`, since item keys are canonical IRIs.
- **Tests** run against `mockTransport()` and the payload builders from `@cigalis/hydralis/testing`, never against a mocked `fetch`.

## Where the details are

| Task                                                  | Page                                                                              |
| ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| Client options, retries, timeouts, `skipInterceptors` | [Client](https://cigalis.github.io/hydralis/guide/client)                         |
| `Item`, `Iri`, `Ref`, `Collection`, `defineResource`  | [Types](https://cigalis.github.io/hydralis/guide/types)                           |
| CRUD, query-string table, query builder               | [CRUD](https://cigalis.github.io/hydralis/guide/resources)                        |
| Page, partial and cursor pagination, renamed params   | [Pagination](https://cigalis.github.io/hydralis/guide/pagination)                 |
| Error classes and guards                              | [Errors](https://cigalis.github.io/hydralis/guide/errors)                         |
| Runtime validation with Zod, Valibot, ArkType         | [Validation](https://cigalis.github.io/hydralis/guide/validation)                 |
| Multipart and presigned uploads                       | [Uploads](https://cigalis.github.io/hydralis/guide/uploads)                       |
| axios, ky, ofetch, custom transports                  | [Transports](https://cigalis.github.io/hydralis/guide/transports)                 |
| Generated output and how types are built              | [Code generation](https://cigalis.github.io/hydralis/guide/codegen)               |
| `resourceQueries`, query keys, mutations, infinite    | [TanStack Query](https://cigalis.github.io/hydralis/guide/tanstack)               |
| `mockTransport`, `hydraItem`, `hydraCollection`       | [Testing](https://cigalis.github.io/hydralis/guide/testing)                       |
| What API Platform 5 actually sends                    | [API Platform cheat sheet](https://cigalis.github.io/hydralis/guide/api-platform) |
