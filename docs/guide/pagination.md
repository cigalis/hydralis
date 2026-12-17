---
description: 'Page and cursor pagination over Hydra collections with Hydralis: one page, every page, renamed parameters and plain JSON.'
---

# Pagination

## One page

`list()` returns one page. Its `view` holds the links API Platform sends:
`first`, `last`, `previous` and `next`.

```ts
const page = await books.list({ page: 2, itemsPerPage: 10 })
page.totalItems // missing with partial pagination
page.view?.next // '/books?page=3'
```

## Every page

```ts
for await (const page of books.pages({ itemsPerPage: 50 })) {
  render(page.member)
}

for await (const book of books.items({ 'order[title]': 'asc' })) {
  console.log(book.title)
}
```

`pages()` follows `view.next` and stops when:

- there is no `view` (a single page) or no `next` link;
- a page is empty. With cursor and partial pagination, API Platform always
  sends `next` on a non-empty page, so an empty page is the only reliable end;
- a `next` link repeats.

A `next` link to another origin throws instead of sending your credentials
there.

Use `nextPage(collection)` to get the next link yourself: it returns
`undefined` on an empty page.

## Cursor pagination

```ts
for await (const page of reviews.pages({ 'order[id]': 'desc' }, { mode: 'cursor' })) {
  // ...
}
```

Cursor links are opaque: Hydralis follows them as they are. API Platform 5
computes them for the resource's declared cursor order, so:

- iterate in the declared order (`desc` above). With another `order`, the links
  overlap and pages repeat items;
- only follow `next`. `previous` jumps back to the first page rather than one
  page back;
- `next` and `previous` are present even on an empty page: an empty page is the
  end.

## Renamed parameters

If the API renamed the pagination parameters, tell the client:

```ts
createClient({ baseUrl, pagination: { page: 'p', itemsPerPage: 'size' } })
```

`list({ page: 2 })` then sends `p=2`.

## Plain JSON format

Plain JSON collections have no links. Hydralis counts pages and stops on an
empty page, or on a page shorter than the first one (the server may cap the
page size below `itemsPerPage`), or on a page equal to the previous one (the
server ignores `page` when pagination is disabled for the resource). With
`pagination: false`, it yields one page.
Cursor pagination needs JSON-LD and throws `UnsupportedInFormatError`.
