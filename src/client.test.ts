import { describe, expect, test, vi } from 'vitest'

import { createClient } from './client'
import { HttpError, NetworkError, TimeoutError, ValidationError } from './errors'
import { fetchTransport } from './fetch-transport'
import { mockTransport } from './testing/mock-transport'
import type { Transport } from './transport'

const baseUrl = 'https://api.test'

const failing: Transport = () => Promise.reject(new TypeError('fetch failed'))

const hang: Transport = ({ signal }) =>
  new Promise((_, reject) => signal?.addEventListener('abort', () => reject(signal.reason)))

describe('request', () => {
  test('sends JSON-LD by default and parses the response', async () => {
    const transport = mockTransport().on('GET', '/books/1', {
      body: { '@id': '/books/1', title: 'a' },
    })
    const client = createClient({ baseUrl, transport })
    expect(await client.request({ url: '/books/1' })).toEqual({ '@id': '/books/1', title: 'a' })
    expect(transport.calls[0]?.headers.get('accept')).toBe('application/ld+json')
    expect(transport.calls[0]?.url).toBe('https://api.test/books/1')
  })

  test('uses merge-patch for PATCH and the format media type otherwise', async () => {
    const transport = mockTransport()
      .on('PATCH', '/books/1', { body: {} })
      .on('POST', '/books', { status: 201, body: {} })
    const client = createClient({ baseUrl, transport, format: 'json' })
    await client.request({ method: 'PATCH', url: '/books/1', body: { title: 'b' } })
    await client.request({ method: 'POST', url: '/books', body: { title: 'b' } })
    expect(transport.calls[0]?.headers.get('content-type')).toBe('application/merge-patch+json')
    expect(transport.calls[0]?.body).toBe('{"title":"b"}')
    expect(transport.calls[1]?.headers.get('content-type')).toBe('application/json')
    expect(transport.calls[1]?.headers.get('accept')).toBe('application/json')
  })

  test('leaves FormData and Blob bodies untouched', async () => {
    const transport = mockTransport().on('POST', '/media', { status: 201, body: {} })
    const client = createClient({ baseUrl, transport })
    const form = new FormData()
    form.set('file', new Blob(['x']), 'x.txt')
    await client.request({ method: 'POST', url: '/media', body: form })
    expect(transport.calls[0]?.body).toBe(form)
    expect(transport.calls[0]?.headers.has('content-type')).toBe(false)
  })

  test('appends query parameters and returns undefined for empty bodies', async () => {
    const transport = mockTransport().on('DELETE', '/books/1', { status: 204 })
    const client = createClient({ baseUrl: 'https://api.test/api/', transport })
    expect(
      await client.request({ method: 'DELETE', url: '/books/1', query: 'a=1&b[]=2' }),
    ).toBeUndefined()
    expect(transport.calls[0]?.url).toBe('https://api.test/books/1?a=1&b%5B%5D=2')
  })

  test('returns text for non-JSON responses', async () => {
    const transport = mockTransport().on('GET', '/health', {
      headers: { 'content-type': 'text/plain' },
      body: 'ok',
    })
    expect(await createClient({ baseUrl, transport }).request({ url: '/health' })).toBe('ok')
  })
})

describe('errors', () => {
  test('throws HttpError and ValidationError', async () => {
    const transport = mockTransport()
      .on('POST', '/books', {
        status: 422,
        headers: { 'content-type': 'application/problem+json' },
        body: { violations: [{ propertyPath: 'title', message: 'Blank.' }] },
      })
      .on('GET', '/proxy', {
        status: 502,
        headers: { 'content-type': 'text/html' },
        body: '<html/>',
      })
    const client = createClient({ baseUrl, transport })
    await expect(
      client.request({ method: 'POST', url: '/books', body: {} }),
    ).rejects.toBeInstanceOf(ValidationError)
    const error = await client.request({ url: '/proxy' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(HttpError)
    expect((error as HttpError).body).toBe('<html/>')
  })

  test('wraps transport failures in NetworkError', async () => {
    const error = await createClient({ baseUrl, transport: failing })
      .request({ url: '/x' })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(NetworkError)
    expect((error as NetworkError).cause).toBeInstanceOf(TypeError)
  })

  test('throws TimeoutError on timeout, and the abort reason on user abort', async () => {
    const client = createClient({ baseUrl, transport: hang })
    await expect(client.request({ url: '/x', timeout: 10 })).rejects.toBeInstanceOf(TimeoutError)
    const controller = new AbortController()
    const pending = client.request({ url: '/x', timeout: 1000, signal: controller.signal })
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('retry', () => {
  test('retries idempotent requests on 503 and network errors, honoring Retry-After', async () => {
    let n = 0
    const transport: Transport = async () => {
      n++
      if (n === 1) throw new TypeError('reset')
      if (n === 2) return { status: 503, headers: new Headers({ 'retry-after': '0' }), body: '' }
      return {
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        body: '{"ok":true}',
      }
    }
    const client = createClient({ baseUrl, transport, retry: { retries: 2, baseDelay: 1 } })
    expect(await client.request({ url: '/x' })).toEqual({ ok: true })
    expect(n).toBe(3)
  })

  test('reads Retry-After as an HTTP date', async () => {
    let n = 0
    const past = new Date(Date.now() - 1000).toUTCString()
    const transport: Transport = async () =>
      ++n === 1
        ? { status: 503, headers: new Headers({ 'retry-after': past }), body: '' }
        : { status: 204, headers: new Headers(), body: '' }
    // A 10 s base delay would time the test out: only the date (already past) gives no wait.
    const client = createClient({ baseUrl, transport, retry: { retries: 1, baseDelay: 10_000 } })
    await client.request({ url: '/x' })
    expect(n).toBe(2)
  })

  test('never retries POST or other 4xx', async () => {
    const transport = mockTransport()
      .on('POST', '/x', { status: 503 })
      .on('GET', '/y', { status: 404 })
    const client = createClient({ baseUrl, transport, retry: { retries: 3, baseDelay: 1 } })
    await expect(client.request({ method: 'POST', url: '/x', body: {} })).rejects.toBeInstanceOf(
      HttpError,
    )
    await expect(client.request({ url: '/y' })).rejects.toBeInstanceOf(HttpError)
    expect(transport.calls).toHaveLength(2)
  })
})

describe('interceptors', () => {
  test('run in order, and are skipped with skipInterceptors', async () => {
    const transport = mockTransport()
      .on('GET', '/me', { body: {} })
      .on('PUT', '/upload', { status: 200 })
    const seen: string[] = []
    const client = createClient({
      baseUrl,
      transport,
      headers: { 'x-default': '1' },
      interceptors: {
        request: [
          (r) => {
            r.headers.set('authorization', 'Bearer t')
            return r
          },
        ],
        response: [
          (res) => {
            seen.push(String(res.status))
            return res
          },
        ],
      },
    })
    await client.request({ url: '/me' })
    await client.request({
      method: 'PUT',
      url: 'https://s3.test/upload',
      body: new Blob(['x']),
      skipInterceptors: true,
    })
    expect(transport.calls[0]?.headers.get('authorization')).toBe('Bearer t')
    expect(transport.calls[0]?.headers.get('x-default')).toBe('1')
    expect(transport.calls[1]?.headers.has('authorization')).toBe(false)
    expect(transport.calls[1]?.headers.has('x-default')).toBe(false)
    expect(seen).toEqual(['200'])
  })
})

describe('iris', () => {
  test('toIri strips the API origin only', () => {
    const client = createClient({ baseUrl })
    expect(client.toIri('https://api.test/books/1?x=1')).toBe('/books/1?x=1')
    expect(client.toIri('/books/1')).toBe('/books/1')
    expect(client.toIri('https://s3.test/a')).toBe('https://s3.test/a')
  })
})

describe('fetchTransport', () => {
  test('maps fetch responses', async () => {
    const fetchFn = vi.fn<typeof fetch>(
      async () =>
        new Response('{"a":1}', { status: 201, headers: { 'content-type': 'application/json' } }),
    )
    const response = await fetchTransport(fetchFn)({
      method: 'GET',
      url: 'https://api.test/x',
      headers: new Headers(),
    })
    expect(response).toMatchObject({ status: 201, body: '{"a":1}' })
  })
})
