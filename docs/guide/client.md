---
description: 'Configure the Hydralis client: base URL, request interceptors, authentication, retries, timeouts and the HTTP transport.'
---

# Client

```ts
import { createClient } from '@cigalis/hydralis'

const client = createClient({
  baseUrl: 'https://api.example.com',
  format: 'jsonld', // or 'json'
  timeout: 10_000,
  retry: { retries: 2 },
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

| Option         | Default               | Description                                                                                                                      |
| -------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `baseUrl`      | (required)            | API origin. IRIs and resource paths resolve against it, so they include any route prefix (`/api/books`), like API Platform IRIs. |
| `transport`    | `fetchTransport()`    | How requests are sent. See [Transports](#transports).                                                                            |
| `format`       | `'jsonld'`            | `jsonld` (`application/ld+json`) or plain `json`.                                                                                |
| `headers`      |                       | Headers added to every request.                                                                                                  |
| `interceptors` |                       | `request` and `response` interceptors, run in order.                                                                             |
| `timeout`      | none                  | Timeout in ms. Throws `TimeoutError`.                                                                                            |
| `retry`        | off                   | `{ retries, baseDelay, maxDelay }` for idempotent requests.                                                                      |
| `pagination`   | API Platform defaults | Names of the pagination parameters, if the API renamed them.                                                                     |

## Requests

`client.request({ method, url, query, body, headers, signal, timeout, retry })`
returns the parsed body. `client.send()` returns `{ status, headers, data }`.

- Object and string bodies are sent as JSON: `application/ld+json` (or
  `application/json`), and `application/merge-patch+json` for `PATCH`, as API
  Platform requires. A client-wide `content-type` header never overrides this;
  a per-request one does.
- `FormData`, `Blob`, `URLSearchParams` and binary bodies are sent as is.
- `GET` and `HEAD` requests cannot have a body.
- Errors throw typed [errors](./errors).

## Authentication

Hydralis has no built-in authentication. Add a request interceptor that sets the
header you need (JWT, API key...). A response interceptor can inspect every
response before errors are thrown.

`skipInterceptors: true` sends a request without interceptors and default
headers, for example to upload a file to a presigned S3 URL.

## Retries and timeouts

- Only idempotent methods (`GET`, `HEAD`, `OPTIONS`, `PUT`, `DELETE`) are
  retried, on network errors, `429` and `503`, with exponential backoff.
  `Retry-After` is honored, up to `maxDelay`.
- Other `4xx` statuses are never retried.
- The timeout combines with your own `signal`: a timeout throws `TimeoutError`,
  your abort throws the native `AbortError`.

## Transports

See [Transports](./transports) to use axios, ky or ofetch instead of `fetch`.
