---
description: 'Test code that calls an API Platform API: an in-memory mock transport and builders for JSON-LD/Hydra payloads.'
---

# Testing

`@cigalis/hydralis/testing` replaces the network with an in-memory transport and
builds API Platform payloads.

```ts
import { createClient } from '@cigalis/hydralis'
import {
  hydraCollection,
  hydraItem,
  mockTransport,
  problem,
  violations,
} from '@cigalis/hydralis/testing'

const transport = mockTransport()
  .on('GET', '/books/1', { body: hydraItem('/books/1', { title: 'Dune' }, { type: 'Book' }) })
  .on('GET', '/books', ({ query }) => ({
    body: hydraCollection([], {
      id: '/books',
      totalItems: 0,
      page: Number(query.get('page') ?? 1),
    }),
  }))
  .on('DELETE', '/books/2', problem(404))
  .on(
    'POST',
    '/books',
    violations([{ propertyPath: 'title', message: 'This value should not be blank.' }]),
  )

const client = createClient({ baseUrl: 'https://api.test', transport })
```

## `mockTransport()`

- `.on(method, path, response | handler)` routes a method and a path (the query
  is ignored; read it from the handler's `query`).
- Object bodies are sent as JSON with `application/ld+json`, unless you set a
  `content-type`.
- `.calls` records every request, for assertions.
- Unknown routes answer a 404 problem.

## Payload builders

| Builder                         | Builds                                   |
| ------------------------------- | ---------------------------------------- |
| `hydraItem(id, data, { type })` | `{ '@id', '@type', ...data }`            |
| `hydraCollection(member, init)` | `member`, `totalItems`, and `view` links |
| `problem(status, detail?)`      | an `application/problem+json` response   |
| `violations([...])`             | a 422 response with `violations[]`       |

`hydraCollection` options:

- `page` and `pages` add the `first`, `last`, `previous` and `next` links.
- `next` and `previous` set explicit links, for partial and cursor pagination.
- Leave out `totalItems` for partial and cursor pagination.
- `prefixed: true` emits `hydra:`-prefixed keys.
