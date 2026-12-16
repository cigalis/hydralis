import { InfiniteQueryObserver, MutationObserver, QueryClient } from '@tanstack/query-core'
import { describe, expect, expectTypeOf, test } from 'vitest'

import { createClient } from '../client'
import { defineResource } from '../resource'
import type { ResourceClient } from '../resource-client'
import { mockTransport } from '../testing/mock-transport'
import { resourceQueries } from './index'

interface Book {
  id: number
  title: string
}
const bookResource = defineResource<{
  item: Book
  write: { title: string }
  filters: { title?: string }
}>({
  path: '/books',
})
const baseUrl = 'https://api.test'
const book = (id: number, title = 'a') => ({ '@id': `/books/${id}`, '@type': 'Book', id, title })

function setup() {
  const transport = mockTransport()
  const books = resourceQueries(createClient({ baseUrl, transport }).resource(bookResource))
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return { transport, books, queryClient }
}

test('only has the queries and mutations of the exposed operations', () => {
  const readOnly = defineResource<{ item: Book; operations: 'get' }>({ path: '/books' })
  const books = resourceQueries(createClient({ baseUrl }).resource(readOnly))
  expectTypeOf(books).toHaveProperty('item')
  expectTypeOf(books).toHaveProperty('keys')
  expectTypeOf(books).not.toHaveProperty('list')
  expectTypeOf(books).not.toHaveProperty('replace')
  // A client typed as the full class is gated the same way.
  const full = createClient({ baseUrl }).resource(readOnly) as ResourceClient<{
    item: Book
    operations: 'get'
  }>
  expectTypeOf(resourceQueries(full)).not.toHaveProperty('replace')
})

describe('keys', () => {
  test('item keys use canonical IRIs; list keys sorted queries', () => {
    const { books } = setup()
    expect(books.keys.item(1)).toEqual(['/books', 'item', '/books/1'])
    expect(books.keys.item('https://api.test/books/1')).toEqual(books.keys.item('/books/1'))
    expect(books.keys.list({ title: 'x', page: 2 })).toEqual(
      books.keys.list({ page: 2, title: 'x' }),
    )
  })
})

describe('queries', () => {
  test('item and list fetch through the resource', async () => {
    const { transport, books, queryClient } = setup()
    transport
      .on('GET', '/books/1', { body: book(1) })
      .on('GET', '/books', { body: { member: [book(1)], totalItems: 1 } })
    expect(await queryClient.fetchQuery(books.item(1))).toMatchObject({ title: 'a' })
    expect((await queryClient.fetchQuery(books.list({ title: 'a' }))).totalItems).toBe(1)
    expect(new URL(transport.calls[1]?.url ?? '').search).toBe('?title=a')
  })

  test('infinite queries follow view.next and stop on an empty page', async () => {
    const { transport, books, queryClient } = setup()
    transport.on('GET', '/books', ({ query }) => {
      const page = Number(query.get('page') ?? 1)
      return {
        body: {
          member: page < 3 ? [book(page)] : [],
          view: { '@id': '/books', next: `/books?page=${page + 1}` },
        },
      }
    })
    const observer = new InfiniteQueryObserver(queryClient, books.infinite())
    const unsubscribe = observer.subscribe(() => {})
    await observer.refetch()
    while (observer.getCurrentResult().hasNextPage) await observer.fetchNextPage()
    unsubscribe()
    expect(observer.getCurrentResult().data?.pages.map((p) => p.member.length)).toEqual([1, 1, 0])
  })

  test('infinite queries count pages in json format', async () => {
    const transport = mockTransport().on('GET', '/books', ({ query }) => {
      const page = Number(query.get('page') ?? 1)
      return {
        headers: { 'content-type': 'application/json' },
        body: page < 3 ? [{ id: 2 * page - 1 }, { id: 2 * page }] : [{ id: 5 }],
      }
    })
    const books = resourceQueries(
      createClient({ baseUrl, transport, format: 'json' }).resource(bookResource),
    )
    const queryClient = new QueryClient()
    const observer = new InfiniteQueryObserver(queryClient, books.infinite())
    const unsubscribe = observer.subscribe(() => {})
    await observer.refetch()
    while (observer.getCurrentResult().hasNextPage) await observer.fetchNextPage()
    unsubscribe()
    expect(observer.getCurrentResult().data?.pages.map((p) => p.member.length)).toEqual([2, 2, 1])
  })
})

describe('mutations', () => {
  test('update sets the item and invalidates every list', async () => {
    const { transport, books, queryClient } = setup()
    transport
      .on('GET', '/books', { body: { member: [book(1)] } })
      .on('PATCH', '/books/1', { body: book(1, 'b') })
    await queryClient.fetchQuery(books.list())
    await queryClient.fetchQuery(books.list({ title: 'a' }))
    await new MutationObserver(queryClient, books.update(queryClient)).mutate({
      id: 1,
      patch: { title: 'b' },
    })
    expect(queryClient.getQueryData(books.keys.item('/books/1'))).toMatchObject({ title: 'b' })
    const lists = queryClient.getQueryCache().findAll({ queryKey: books.keys.lists })
    expect(lists.length).toBe(2)
    expect(lists.every((q) => q.state.isInvalidated)).toBe(true)
  })

  test('create seeds the new item; delete removes it', async () => {
    const { transport, books, queryClient } = setup()
    transport
      .on('POST', '/books', { status: 201, body: book(9) })
      .on('DELETE', '/books/9', { status: 204 })
    await new MutationObserver(queryClient, books.create(queryClient)).mutate({ title: 'a' })
    expect(queryClient.getQueryData(books.keys.item(9))).toMatchObject({ id: 9 })
    await new MutationObserver(queryClient, books.delete(queryClient)).mutate(9)
    expect(queryClient.getQueryData(books.keys.item(9))).toBeUndefined()
  })
})
