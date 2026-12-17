---
description: 'Use Hydralis with TanStack Query: query keys, query and mutation options, and infinite queries for API Platform resources.'
---

# TanStack Query

`@cigalis/hydralis/tanstack` builds TanStack Query options for a resource. It
depends only on `@tanstack/query-core` (an optional peer), so it works with
every adapter: React, Vue, Svelte, Solid and Angular.

```ts
import { resourceQueries } from '@cigalis/hydralis/tanstack'

const books = resourceQueries(client.resource(bookResource))

useQuery(books.item(1))
useQuery(books.list({ title: 'dune', page: 2 }))
useInfiniteQuery(books.infinite({ 'order[title]': 'asc' }))
useMutation(books.update(queryClient)) // mutate({ id: 1, patch: { title: 'x' } })
```

## Keys

| Key                      | Value                       |
| ------------------------ | --------------------------- |
| `books.keys.all`         | `['/books']`                |
| `books.keys.lists`       | `['/books', 'list']`        |
| `books.keys.list(query)` | `['/books', 'list', 'a=1']` |
| `books.keys.item(id)`    | `['/books', 'item', iri]`   |

Item keys use the canonical IRI, so `item(1)`, `item('/books/1')` and
`item('https://api.example.com/books/1')` share one cache entry. List keys use
the serialized, sorted query.

## Mutations

Mutation builders take the `QueryClient`:

| Builder                | Variables       | On success                                  |
| ---------------------- | --------------- | ------------------------------------------- |
| `create(queryClient)`  | body            | seeds the item (JSON-LD), invalidates lists |
| `update(queryClient)`  | `{ id, patch }` | sets the item, invalidates lists            |
| `replace(queryClient)` | `{ id, body }`  | sets the item, invalidates lists            |
| `delete(queryClient)`  | `id`            | removes the item, invalidates lists         |

Queries and mutations follow the resource's `operations` type: a read-only
resource has no `update` or `delete` builder.

Spread the result to add your own callbacks, and call the original
`onSuccess` from yours if you replace it.

## Infinite queries

In JSON-LD, pages follow `view.next`, for page and cursor pagination alike. In
the plain `json` format, pages are counted and the last one is the first empty
page or the first page shorter than the first one.

Queries pass TanStack's `signal` to the request, so unmounting cancels it.
