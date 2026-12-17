---
description: 'Validate API Platform payloads at runtime with Hydralis and any Standard Schema library: Zod, Valibot or ArkType.'
---

# Validation

Hydralis trusts the API by default. To check payloads at runtime, give a
resource [Standard Schema](https://standardschema.dev) validators: Zod, Valibot,
ArkType and others implement it, and Hydralis needs no extra dependency.

```ts
import * as v from 'valibot'

const Book = v.object({ title: v.string(), publishedAt: v.pipe(v.string(), v.isoDate()) })

const books = defineResource<{ item: v.InferOutput<typeof Book> }>({
  path: '/books',
  schemas: { item: Book },
})
```

| Schema  | Validates                                          |
| ------- | -------------------------------------------------- |
| `item`  | responses of `get`, `create`, `update`, `replace`  |
| `list`  | each collection member (defaults to `item`)        |
| `write` | the body of `create` and `replace`, before sending |
| `patch` | the body of `update`, before sending               |

The schema's output replaces the value, so transforms (dates, defaults) apply.
`@context`, `@id` and `@type` are kept even when the schema strips unknown keys.

A failure throws a `SchemaError` with `target` (`'request'` or `'response'`) and
the schema's `issues`. Use `isSchemaError(error)` to detect it.
