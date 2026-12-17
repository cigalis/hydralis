---
description: 'Install Hydralis, create a client and make your first typed request to an API Platform JSON-LD/Hydra API in TypeScript.'
---

# Getting started

## Requirements

- An API built with [API Platform](https://api-platform.com) 5.
- Browsers: any modern browser (ES2022).
- Server runtimes: Node.js 26 or later, Deno, Bun.

## Installation

```sh
pnpm add @cigalis/hydralis
```

## Agent skill

Coding agents (Claude Code, Codex, Cursor...) can learn Hydralis from its
[skill](https://github.com/cigalis/hydralis/tree/main/skills/hydralis):

```sh
npx skills add cigalis/hydralis
```

## A first example

Say your API Platform app exposes a `Book` resource at `/api/books`, behind a
JWT. The steps below list books, create one and show validation errors.

### 1. Generate the types

Point the code generator at the API's OpenAPI and Hydra documentation:

```sh
npx hydralis generate \
  --openapi https://api.example.com/api/docs.jsonopenapi \
  --hydra https://api.example.com/api/docs.jsonld \
  --out src/api.gen.ts
```

`src/api.gen.ts` now holds a `Book` interface and a `books` resource
definition, with its filters and the operations the API exposes. Commit it, and
run the command again when the API changes. See [Code generation](./codegen).

### 2. Create a client

```ts
// src/client.ts
import { createClient } from '@cigalis/hydralis'

export const client = createClient({
  baseUrl: 'https://api.example.com',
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

`baseUrl` is the API origin: resource paths and IRIs, such as `/api/books/1`,
resolve against it. See [Client](./client).

### 3. Read and write books

```ts
import { isValidationError } from '@cigalis/hydralis'

import { books as bookResource } from './api.gen'
import { client } from './client'

const books = client.resource(bookResource)

// One page, filtered and sorted
const page = await books.list({ title: 'dune', 'order[title]': 'asc' })
page.totalItems // 3
page.member[0]?.title // 'Dune'

// One book, by id or IRI
const dune = await books.get(1)
dune['@id'] // '/api/books/1'

// Create a book and show the form errors the API returns
try {
  const created = await books.create({ title: '', author: '/api/authors/1' })
  console.log(`Created ${created['@id']}`)
} catch (error) {
  if (isValidationError(error)) {
    const fields = error.violationsByField()
    fields['title']?.[0]?.message // 'This value should not be blank.'
  } else {
    throw error
  }
}

// Every book, page after page
for await (const book of books.items({ 'order[title]': 'asc' })) {
  console.log(book.title)
}
```

Every call is typed from the generated file: a filter the API does not declare,
a missing required field or an operation the resource does not expose fails to
compile.

## Next steps

- [CRUD](./resources): update, replace, delete and the query builder.
- [Pagination](./pagination): pages, cursors and their limits.
- [Errors](./errors): every error Hydralis throws.
- [Uploads](./uploads): files and upload progress.
- [TanStack Query](./tanstack): query and mutation options for your framework.
- [Testing](./testing): a mock transport for your tests.
