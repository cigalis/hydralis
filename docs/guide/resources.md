# CRUD

`client.resource(definition)` returns typed operations for one
[resource](./types#resources).

```ts
const books = client.resource(bookResource)

const book = await books.get(1) // or books.get('/books/1')
const page = await books.list({ title: 'dune', 'order[title]': 'asc', page: 2 })
const created = await books.create({ title: 'Dune' })
await books.update(created['@id'], { title: 'Dune Messiah' }) // PATCH, merge patch
await books.replace(1, { title: 'Dune' }) // PUT, full replacement
await books.delete(1)
```

- Ids fill the resource's `itemPath` template (`/books/{id}` by default) and
  are URL-encoded. IRIs and absolute URLs pass through, but a URL on another
  origin than `baseUrl` throws instead of sending your credentials there.
- `update()` sends `application/merge-patch+json`: only the given fields change.
- `replace()` sends `PUT`. API Platform only exposes it when the resource enables
  the `Put` operation, and it replaces the whole item.
- An operation missing from the resource's `operations` throws before any
  request.
- Every method takes a last `{ signal, timeout, retry, headers }` argument.

## Query parameters

`list()` takes the resource's filters and the pagination parameters (`page`,
`itemsPerPage`, `pagination`, `partial`). Values are serialized the way API
Platform reads them:

| Input                                                        | Query string                 |
| ------------------------------------------------------------ | ---------------------------- |
| `{ 'order[title]': 'asc' }` or `{ order: { title: 'asc' } }` | `order[title]=asc`           |
| `{ order: { author: { name: 'asc' } } }`                     | `order[author.name]=asc`     |
| `{ 'author.name': 'Herbert' }` (nested property filter)      | `author.name=Herbert`        |
| `{ genre: ['sf', 'fantasy'] }`                               | `genre[]=sf&genre[]=fantasy` |
| `{ 'price[between]': [10, 20] }`                             | `price[between]=10..20`      |
| `{ 'publishedAt[after]': new Date(...) }`                    | ISO 8601 date                |
| `{ 'exists[isbn]': true }`                                   | `exists[isbn]=true`          |
| `undefined` or `null`                                        | skipped                      |

## Plain JSON format

With `format: 'json'`, items have no `@id` or `@type`, and collections are plain
arrays, returned as `{ member }` without `totalItems` or pagination links.

## Query builder

`query(resource)` builds the same object with checks on every filter name and
value, based on the resource's `filters` type.

```ts
import { query } from '@cigalis/hydralis'

const q = query(bookResource)
  .where('title', 'dune')
  .order('title', 'asc') // order[title]=asc
  .compare('price', 'between', '10..20') // price[between]=10..20
  .compare('publishedAt', 'after', new Date('2020-01-01'))
  .exists('isbn') // exists[isbn]=true
  .where('page', 2)
  .build()

await books.list(q)
```

`order()`, `compare()` and `exists()` only accept fields the resource declares
for that filter. `raw(key, value)` sets any parameter without checks.
