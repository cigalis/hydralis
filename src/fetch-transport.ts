import type { Transport } from './transport'

/** The default transport, built on the global `fetch` (or the one you pass). */
export function fetchTransport(fetchFn: typeof fetch = globalThis.fetch): Transport {
  return async ({ method, url, headers, body, signal }) => {
    const response = await fetchFn(url, {
      method,
      headers,
      body: body ?? null,
      signal: signal ?? null,
    })
    return {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      body: await response.text(),
    }
  }
}
