import { describe, expect, test } from 'vitest'

import { createClient } from './client'
import { HydralisError, UnsupportedInFormatError } from './errors'
import { type Iri, iriOf, isEmbedded } from './jsonld'
import { serializeQuery } from './query'
import { defineResource } from './resource'
import { mockTransport } from './testing/mock-transport'

const baseUrl = 'https://api.test'
const items = defineResource<{ item: { id: number } }>({ path: '/items' })

async function collect<T>(iterator: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = []
  for await (const value of iterator) out.push(value)
  return out
}

describe('content type', () => {
  test('a client-wide content-type never overrides the body type', async () => {
    const transport = mockTransport()
      .on('PATCH', '/items/1', { body: {} })
      .on('POST', '/media', { status: 201, body: {} })
    const client = createClient({
      baseUrl,
      transport,
      headers: { 'content-type': 'application/ld+json' },
    })
    await client.request({ method: 'PATCH', url: '/items/1', body: { a: 1 } })
    await client.request({ method: 'POST', url: '/media', body: new FormData() })
    expect(transport.calls[0]?.headers.get('content-type')).toBe('application/merge-patch+json')
    expect(transport.calls[1]?.headers.has('content-type')).toBe(false)
  })

  test('string bodies are JSON; per-request headers win', async () => {
    const transport = mockTransport()
      .on('PATCH', '/items/1', { body: {} })
      .on('POST', '/items', { status: 201, body: {} })
    const client = createClient({ baseUrl, transport })
    await client.request({ method: 'PATCH', url: '/items/1', body: '{"a":1}' })
    await client.request({
      method: 'POST',
      url: '/items',
      body: '{}',
      headers: { 'content-type': 'text/csv' },
    })
    expect(transport.calls[0]?.body).toBe('{"a":1}')
    expect(transport.calls[0]?.headers.get('content-type')).toBe('application/merge-patch+json')
    expect(transport.calls[1]?.headers.get('content-type')).toBe('text/csv')
  })

  test('binary bodies pass through; GET bodies are rejected', async () => {
    const transport = mockTransport().on('PUT', '/raw', { status: 204 })
    const client = createClient({ baseUrl, transport })
    const bytes = new Uint8Array([1, 2])
    await client.request({ method: 'PUT', url: '/raw', body: bytes })
    expect(transport.calls[0]?.body).toBe(bytes)
    await expect(client.request({ url: '/raw', body: {} })).rejects.toBeInstanceOf(TypeError)
  })
})

describe('json pagination', () => {
  test('pagination: false yields one page', async () => {
    const transport = mockTransport().on('GET', '/items', {
      headers: { 'content-type': 'application/json' },
      body: Array.from({ length: 40 }, (_, id) => ({ id })),
    })
    const resource = createClient({ baseUrl, transport, format: 'json' }).resource(items)
    expect(await collect(resource.pages({ pagination: false }))).toHaveLength(1)
  })

  test('a server that ignores page ends the iteration instead of looping', async () => {
    const transport = mockTransport().on('GET', '/items', {
      headers: { 'content-type': 'application/json' },
      body: [{ id: 1 }, { id: 2 }],
    })
    const resource = createClient({ baseUrl, transport, format: 'json' }).resource(items)
    expect(await collect(resource.items())).toHaveLength(2)
    expect(transport.calls).toHaveLength(2)
  })

  test('a server-clamped page size does not stop the iteration early', async () => {
    const transport = mockTransport().on('GET', '/items', ({ query }) => {
      const page = Number(query.get('page'))
      const count = page <= 2 ? 40 : page === 3 ? 10 : 0
      return {
        headers: { 'content-type': 'application/json' },
        body: Array.from({ length: count }, (_, id) => ({ id: page * 100 + id })),
      }
    })
    const resource = createClient({ baseUrl, transport, format: 'json' }).resource(items)
    expect(await collect(resource.items({ itemsPerPage: 100 }))).toHaveLength(90)
  })
})

test('pagination links to another origin are refused', async () => {
  const transport = mockTransport().on('GET', '/items', {
    body: {
      member: [{ id: 1 }],
      view: { '@id': '/items', next: 'https://evil.test/items?page=2' },
    },
  })
  const resource = createClient({ baseUrl, transport }).resource(items)
  await expect(collect(resource.pages())).rejects.toBeInstanceOf(HydralisError)
})

test('ids and IRIs on another origin are refused before sending', async () => {
  const transport = mockTransport()
  const resource = createClient({ baseUrl, transport }).resource(items)
  await expect(resource.get('//evil.test/steal')).rejects.toBeInstanceOf(HydralisError)
  await expect(resource.delete('https://evil.test/items/1')).rejects.toBeInstanceOf(HydralisError)
  expect(transport.calls).toHaveLength(0)
})

test('prototype keys are not mistaken for pagination names', () => {
  const resource = createClient({ baseUrl }).resource(items)
  expect(resource.listQuery({ constructor: 'x' }).toString()).toBe('constructor=x')
})

test('nested query objects use dotted property paths', () => {
  expect([...serializeQuery({ order: { author: { name: 'asc' } } })]).toEqual([
    ['order[author.name]', 'asc'],
  ])
})

describe('refs', () => {
  test('iriOf throws on embedded objects without @id', () => {
    const plain = { name: 'x' } as never
    expect(isEmbedded(plain)).toBe(true)
    expect(() => iriOf(plain)).toThrow(UnsupportedInFormatError)
  })

  test('an untyped IRI is assignable to a typed one', () => {
    const value: string = '/authors/1'
    const typed: Iri<{ name: string }> = value
    expect(typed).toBe('/authors/1')
  })
})
