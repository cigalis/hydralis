---
description: 'Typed errors in Hydralis: RFC 7807 problem details, API Platform validation violations and type guards to handle them.'
---

# Errors

Every error Hydralis throws extends `HydralisError`.

| Error                      | When                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `HttpError`                | The API answered with a status of 400 or more. Holds `status`, `body` (parsed JSON or raw text) and `problem` (RFC 7807 details). |
| `ValidationError`          | A 422 with constraint violations. Extends `HttpError`.                                                                            |
| `NetworkError`             | No response at all (DNS, connection, CORS). The original error is in `cause`.                                                     |
| `TimeoutError`             | The request exceeded its `timeout`. A user abort stays a native `AbortError`.                                                     |
| `UnsupportedInFormatError` | A JSON-LD-only feature was used with the plain `json` format.                                                                     |

## Validation errors

```ts
import { isValidationError } from '@cigalis/hydralis'

try {
  await books.create({ title: '' })
} catch (error) {
  if (isValidationError(error)) {
    const fields = error.violationsByField()
    fields['title']?.[0]?.message // 'This value should not be blank.'
  }
}
```

`violationsByField()` groups violations by `propertyPath`, as sent by the API
(`title`, `items[0].name`). Violations on the whole object use the `''` key.

## Type guards

Prefer the guards (`isHydralisError`, `isHttpError`, `isValidationError`,
`isNetworkError`, `isTimeoutError`) over `instanceof`: they also work across
realms and with duplicated copies of the package.

API Platform sends errors as `application/problem+json`, even for JSON-LD
requests, with or without `hydra:` prefixes. Hydralis handles all variants, and
keeps the raw text when the body is not JSON (a proxy's HTML 502 page, for
example).
