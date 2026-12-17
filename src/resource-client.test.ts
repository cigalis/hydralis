import { describe, expect, expectTypeOf, test, vi } from 'vitest'

import { createClient } from './client'
import { HydralisError } from './errors'
import type { Collection, Item } from './jsonld'
import { defineResource } from './resource'
import { mockTransport } from './testing/mock-transport'
import type { UploadProgress } from './transport'

interface Book {
  id: number
  title: string
}
interface BookSummary {
  title: string
}

const books = defineResource<{
  item: Book
  list: BookSummary
  write: { title: string }
  filters: { title?: string; 'order[title]'?: 'asc' | 'desc' }
}>({ path: '/books', itemPath: '/books/{id}' })

const book = { '@id': '/books/1', '@type': 'Book', id: 1, title: 'a' }

describe('ResourceClient', () => {
  test('get accepts ids and IRIs', async () => {
    const transport = mockTransport().on('GET', '/books/1', { body: book })
    const resource = createClient({ baseUrl: 'https://api.test', transport }).resource(books)
    const item = await resource.get(1)
    expectTypeOf(item).toEqualTypeOf<Item<Book>>()
    expect(item.title).toBe('a')
    await resource.get('/books/1')
    expect(transport.calls.map((c) => c.url)).toEqual([
      'https://api.test/books/1',
      'https://api.test/books/1',
    ])
  })

  test('list serializes filters and maps renamed pagination parameters', async () => {
    const transport = mockTransport().on('GET', '/books', {
      body: {
        'hydra:member': [{ '@id': '/books/1', '@type': 'Book', title: 'a' }],
        'hydra:totalItems': 1,
      },
    })
    const client = createClient({
      baseUrl: 'https://api.test',
      transport,
      pagination: { page: 'p' },
    })
    const list = await client
      .resource(books)
      .list({ title: 'dune', 'order[title]': 'asc', page: 2, itemsPerPage: 5 })
    expectTypeOf(list).toEqualTypeOf<Collection<Item<BookSummary>>>()
    expect(list.totalItems).toBe(1)
    const url = new URL(transport.calls[0]?.url ?? '')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      title: 'dune',
      'order[title]': 'asc',
      p: '2',
      itemsPerPage: '5',
    })
  })

  test('create passes onUploadProgress to the transport', async () => {
    const transport = mockTransport().on('POST', '/books', { status: 201, body: book })
    const resource = createClient({ baseUrl: 'https://api.test', transport }).resource(books)
    const onUploadProgress = vi.fn<(progress: UploadProgress) => void>()
    await resource.create(new FormData(), { onUploadProgress })
    expect(transport.calls[0]?.onUploadProgress).toBe(onUploadProgress)
  })

  test('create, update, replace and delete use the right methods', async () => {
    const transport = mockTransport()
      .on('POST', '/books', { status: 201, body: book })
      .on('PATCH', '/books/1', { body: book })
      .on('PUT', '/books/1', { body: book })
      .on('DELETE', '/books/1', { status: 204 })
    const resource = createClient({ baseUrl: 'https://api.test', transport }).resource(books)
    await resource.create({ title: 'a' })
    await resource.update(1, { title: 'b' })
    await resource.replace('/books/1', { title: 'c' })
    expect(await resource.delete(1)).toBeUndefined()
    expect(
      transport.calls.map((c) => `${c.method} ${c.headers.get('content-type') ?? ''}`),
    ).toEqual([
      'POST application/ld+json',
      'PATCH application/merge-patch+json',
      'PUT application/ld+json',
      'DELETE ',
    ])
  })

  test('json format returns plain items and array collections', async () => {
    const transport = mockTransport()
      .on('GET', '/books', {
        headers: { 'content-type': 'application/json' },
        body: [{ title: 'a' }],
      })
      .on('GET', '/books/7', {
        headers: { 'content-type': 'application/json' },
        body: { id: 7, title: 'a' },
      })
    const resource = createClient({
      baseUrl: 'https://api.test',
      transport,
      format: 'json',
    }).resource(books)
    const list = await resource.list()
    expectTypeOf(list).toEqualTypeOf<Collection<BookSummary>>()
    expect(list).toEqual({ member: [{ title: 'a' }] })
    expectTypeOf(await resource.get(7)).toEqualTypeOf<Book>()
  })

  test('refuses operations the resource does not expose', async () => {
    const readOnly = defineResource<{ item: Book }>({ path: '/books', operations: ['get', 'list'] })
    const resource = createClient({
      baseUrl: 'https://api.test',
      transport: mockTransport(),
    }).resource(readOnly)
    await expect(resource.delete(1)).rejects.toBeInstanceOf(HydralisError)
  })

  test('only has the methods of the exposed operations', () => {
    const readOnly = defineResource<{ item: Book; operations: 'get' | 'list' }>({
      path: '/books',
      operations: ['get', 'list'],
    })
    const resource = createClient({ baseUrl: 'https://api.test' }).resource(readOnly)
    expectTypeOf(resource).toHaveProperty('get')
    expectTypeOf(resource).toHaveProperty('items')
    expectTypeOf(resource).not.toHaveProperty('delete')
    expectTypeOf(resource).not.toHaveProperty('replace')
    const writeOnly = createClient({ baseUrl: 'https://api.test' }).resource(
      defineResource<{ item: Book; operations: 'create' }>({ path: '/books' }),
    )
    expectTypeOf(writeOnly).toHaveProperty('create')
    expectTypeOf(writeOnly).not.toHaveProperty('pages')
    expectTypeOf(writeOnly).not.toHaveProperty('page')
    // @ts-expect-error the runtime list must stay within the declared operations
    defineResource<{ item: Book; operations: 'get' }>({ path: '/books', operations: ['delete'] })
  })

  test('ids are URL-encoded and default to path/{id}', () => {
    const resource = createClient({ baseUrl: 'https://api.test' }).resource(
      defineResource<{ item: Book }>({ path: '/books' }),
    )
    expect(resource.itemPath('a b')).toBe('/books/a%20b')
    expect(resource.itemPath('https://api.test/books/1')).toBe('https://api.test/books/1')
  })
})
