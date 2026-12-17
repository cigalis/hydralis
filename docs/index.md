---
layout: home
title: Hydralis
titleTemplate: Typed TypeScript client for API Platform
description: 'Hydralis is a typed TypeScript client for API Platform JSON-LD/Hydra APIs: items, collections, pagination, filters and errors, with any framework.'
hero:
  name: Hydralis
  text: A typed client for API Platform
  tagline: JSON-LD and Hydra, items and collections, pagination and filters. Works with any framework and any HTTP library.
  image:
    light: /hydralis.svg
    dark: /hydralis-dark.svg
    alt: Hydralis logo
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: GitHub
      link: https://github.com/cigalis/hydralis
features:
  - title: Typed from your API
    details: Generate TypeScript types from your API Platform OpenAPI and Hydra documentation.
    link: /guide/codegen
    linkText: Code generation
  - title: Framework-agnostic
    details: Plain functions and objects. Bring fetch, axios, ky or ofetch, and plug TanStack Query on top.
    link: /guide/transports
    linkText: Transports
  - title: Made for API Platform 5
    details: Hydra collections, page and cursor pagination, filters, merge-patch updates and RFC 7807 errors.
    link: /guide/api-platform
    linkText: Cheat sheet
  - title: Errors you can show
    details: Validation violations grouped by field, ready for your forms. Every error is typed, with type guards.
    link: /guide/errors
    linkText: Errors
  - title: TanStack Query built in
    details: Query keys, queries, infinite lists and mutations that keep the cache in sync. React, Vue, Svelte, Solid, Angular.
    link: /guide/tanstack
    linkText: TanStack Query
  - title: Easy to test
    details: An in-memory mock transport and builders for Hydra items, collections and errors. No server needed.
    link: /guide/testing
    linkText: Testing
---

## What is Hydralis?

[API Platform](https://api-platform.com) builds the back end: a REST API that
speaks JSON-LD and Hydra. Hydralis is the front-end half: it lets your web app,
mobile app or Node.js service talk to that API without writing the plumbing.

- **For developers**: no hand-written types, no URL building, no pagination
  loops. Your editor knows every resource, field and filter.
- **For teams**: when the API changes, regenerate the types and the compiler
  lists every line to update, before your users find the bug.
- **For any stack**: browser, Node.js, Deno or Bun; React, Vue, Svelte, Angular
  or none at all.

## From API to typed code in three steps

::: code-group

```sh [1. Generate]
npx hydralis generate \
  --openapi https://api.example.com/api/docs.jsonopenapi \
  --hydra https://api.example.com/api/docs.jsonld \
  --out src/api.gen.ts
```

```ts [2. Connect]
import { createClient } from '@cigalis/hydralis'

import { books as bookResource } from './api.gen'

const client = createClient({ baseUrl: 'https://api.example.com' })
const books = client.resource(bookResource)
```

```ts [3. Use]
// One page, filtered and sorted
const page = await books.list({ title: 'dune', 'order[title]': 'asc' })
page.totalItems // 3
page.member[0]?.title // 'Dune'

// Every book, page after page
for await (const book of books.items()) {
  console.log(book.title)
}
```

:::

Every call is checked against your API: a filter it does not declare, a
missing required field or an operation it does not expose fails to compile.

## Form errors, ready to display

API Platform answers invalid data with a list of violations. Hydralis turns
them into a typed error, grouped by field:

```ts
import { isValidationError } from '@cigalis/hydralis'

try {
  await books.create({ title: '', author: '/api/authors/1' })
} catch (error) {
  if (isValidationError(error)) {
    const fields = error.violationsByField()
    fields['title']?.[0]?.message // 'This value should not be blank.'
  }
}
```

## Fits the tools you already use

| You use                         | Hydralis gives you                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| `fetch`, axios, ky or ofetch    | [a transport](./guide/transports) that keeps your HTTP config                            |
| TanStack Query                  | [query and mutation options](./guide/tanstack), cache keys included                      |
| Vitest, Jest or any test runner | [a mock transport](./guide/testing) and Hydra payload builders                           |
| Claude Code, Codex, Cursor      | [an agent skill](./guide/getting-started#agent-skill): `npx skills add cigalis/hydralis` |

## Try it

```sh
pnpm add @cigalis/hydralis
```

Then follow the [getting started guide](./guide/getting-started). Hydralis is
open source, under the Apache-2.0 license.
