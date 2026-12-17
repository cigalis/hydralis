---
description: 'Send Hydralis requests with fetch, axios, ky or ofetch, keep your HTTP configuration, or write your own transport.'
---

# Transports

A transport sends one HTTP request. Hydralis uses `fetch` by default; you can
use your own HTTP library instead, and keep its configuration.

| Library           | Import                                                      | Upload progress             |
| ----------------- | ----------------------------------------------------------- | --------------------------- |
| `fetch` (default) | `fetchTransport(fetch?)` from `@cigalis/hydralis`           | no                          |
| axios             | `axiosTransport(instance)` from `@cigalis/hydralis/axios`   | yes                         |
| ky                | `kyTransport(instance)` from `@cigalis/hydralis/ky`         | yes (needs request streams) |
| ofetch            | `ofetchTransport(instance)` from `@cigalis/hydralis/ofetch` | no                          |

```ts
import { createClient } from '@cigalis/hydralis'
import { axiosTransport } from '@cigalis/hydralis/axios'
import axios from 'axios'

const http = axios.create({ withCredentials: true })
const client = createClient({ baseUrl: 'https://api.example.com', transport: axiosTransport(http) })
```

axios, ky and ofetch are optional peer dependencies: install the one you use.
Hydralis disables their own retries, timeouts and error throwing, and handles
them itself, so every transport behaves the same way. Every transport passes the
same contract tests against a real HTTP server.

## Writing a transport

A transport is a function:

```ts
import type { Transport } from '@cigalis/hydralis'

const transport: Transport = async ({ method, url, headers, body, signal, onUploadProgress }) => {
  // send the request...
  return { status: 200, statusText: 'OK', headers: new Headers(), body: '{"raw":"text"}' }
}
```

- Resolve for every HTTP status: the client turns error statuses into typed errors.
- Reject only when no response arrives (the client wraps it in `NetworkError`),
  or with `signal.reason` when `signal` aborts.
- Return the raw body text (`''` when empty): the client parses it.
