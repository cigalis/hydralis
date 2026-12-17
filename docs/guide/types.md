---
description: 'Typed Item, Iri and Collection for API Platform JSON-LD/Hydra payloads, and resource definitions that tie them together.'
---

# Items, collections and resources

## Items and IRIs

API Platform sends JSON-LD items: the resource fields plus `@id`, `@type` and
sometimes `@context`. Hydralis keeps that shape as is.

```ts
import type { Item, Iri, Ref } from '@cigalis/hydralis'

interface Author {
  name: string
}

interface Book {
  title: string
  author: Ref<Author> // an IRI or an embedded author, depending on serialization groups
}

declare const book: Item<Book>
book['@id'] // Iri<Book>, e.g. '/books/1'
```

- `Iri<T>` is a string that remembers the type it points to.
- `Ref<T>` is `Iri<T> | Item<T>`. Use `iriOf(ref)` to get the IRI and
  `isEmbedded(ref)` to narrow to the embedded item. In the plain `json` format,
  embedded objects have no `@id`, and `iriOf()` throws `UnsupportedInFormatError`.
- API Platform omits `null` fields: a nullable field may be missing from the
  payload. Generated types mark nullable fields optional.

## Collections

`Collection<T>` has `member`, and when the API sends them, `totalItems`, `view`
(pagination links) and `search`. Hydralis always uses unprefixed keys, whether
or not the API is configured with `hydra_prefix`. `toCollection(payload)`
normalizes a raw payload, including plain JSON arrays.

## Resources

A resource describes one API endpoint and its types. Write it by hand, or let
the code generator emit it.

```ts
import { defineResource } from '@cigalis/hydralis'

export const books = defineResource<{
  item: Book // GET /books/{id}
  list: BookSummary // GET /books members (defaults to item)
  write: BookInput // POST and PUT bodies
  patch: Partial<BookInput> // PATCH body
  filters: { title?: string; 'order[title]'?: 'asc' | 'desc' }
  operations: 'get' | 'list' | 'create' | 'update' | 'delete' // no PUT
}>({
  path: '/books',
  itemPath: '/books/{id}',
  operations: ['get', 'list', 'create', 'update', 'delete'],
})
```

`operations` in the type argument limits the client to those methods (see
[CRUD](./resources)); the `operations` array checks them at runtime. Both
default to every operation.
