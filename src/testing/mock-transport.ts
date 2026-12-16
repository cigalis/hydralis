import type { HttpMethod, Transport, TransportRequest } from '../transport'
import { problem } from './payloads'

export interface MockResponse {
  status?: number
  headers?: Record<string, string>
  /** Objects are sent as JSON (`application/ld+json` unless a content type is given). */
  body?: unknown
}

export type MockHandler = (
  request: TransportRequest & { path: string; query: URLSearchParams },
) => MockResponse | Promise<MockResponse>

export interface MockTransport extends Transport {
  /** Every request received, in order. */
  readonly calls: TransportRequest[]
  on(method: HttpMethod, path: string, handler: MockHandler | MockResponse): MockTransport
}

/** An in-memory transport: routes `METHOD path` (query ignored) to handlers. Unknown routes return 404. */
export function mockTransport(): MockTransport {
  const routes = new Map<string, MockHandler>()
  const calls: TransportRequest[] = []
  const transport = async (request: TransportRequest) => {
    calls.push(request)
    if (request.signal?.aborted) throw request.signal.reason
    const url = new URL(request.url)
    const handler = routes.get(`${request.method} ${url.pathname}`)
    const result = handler
      ? await handler({ ...request, path: url.pathname, query: url.searchParams })
      : problem(404, `No mock for ${request.method} ${url.pathname}`)
    const headers = new Headers(result.headers)
    let body = ''
    if (typeof result.body === 'string') body = result.body
    else if (result.body !== undefined) {
      body = JSON.stringify(result.body)
      if (!headers.has('content-type')) headers.set('content-type', 'application/ld+json')
    }
    return { status: result.status ?? 200, headers, body }
  }
  const mock: MockTransport = Object.assign(transport, {
    calls,
    on(method: HttpMethod, path: string, handler: MockHandler | MockResponse) {
      routes.set(`${method} ${path}`, typeof handler === 'function' ? handler : () => handler)
      return mock
    },
  })
  return mock
}
