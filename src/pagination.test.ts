import { describe, expect, test } from 'vitest'

import { createClient } from './client'
import { UnsupportedInFormatError } from './errors'
import { defineResource } from './resource'
import { nextPage } from './resource-client'
import { mockTransport } from './testing/mock-transport'

interface Review {
  id: number
}
const reviews = defineResource<{ item: Review }>({ path: '/reviews' })
const baseUrl = 'https://api.test'
const item = (id: number) => ({ '@id': `/reviews/${id}`, '@type': 'Review', id })

async function collect<T>(iterator: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = []
  for await (const value of iterator) out.push(value)
  return out
}

describe('pages', () => {
  test('a collection without view is a single page', async () => {
    const transport = mockTransport().on('GET', '/reviews', {
      body: { member: [item(1)], totalItems: 1 },
    })
    const resource = createClient({ baseUrl, transport }).resource(reviews)
    expect(await collect(resource.pages())).toHaveLength(1)
  })

  test('page pagination follows view.next until the last page', async () => {
    const transport = mockTransport().on('GET', '/reviews', ({ query }) => {
      const page = Number(query.get('page') ?? 1)
      return {
        body: {
          member: [item(page)],
          totalItems: 3,
          view: {
            '@id': `/reviews?page=${page}`,
            first: '/reviews?page=1',
            last: '/reviews?page=3',
            ...(page < 3 ? { next: `/reviews?page=${page + 1}` } : {}),
          },
        },
      }
    })
    const resource = createClient({ baseUrl, transport }).resource(reviews)
    const ids = (await collect(resource.items())).map((r) => r.id)
    expect(ids).toEqual([1, 2, 3])
  })

  test('cursor pagination stops on an empty page even when next is present', async () => {
    const pages: Record<string, number[]> = { '': [3, 2], 'id[lt]=2': [1], 'id[lt]=1': [] }
    const transport = mockTransport().on('GET', '/reviews', ({ query }) => {
      const key = query.has('id[lt]') ? `id[lt]=${query.get('id[lt]')}` : ''
      const ids = pages[key] ?? []
      const last = ids.at(-1) ?? 1
      return {
        body: {
          member: ids.map(item),
          view: {
            '@id': '/reviews',
            previous: '/reviews?id[gt]=3',
            next: `/reviews?order[id]=desc&id[lt]=${last}`,
          },
        },
      }
    })
    const resource = createClient({ baseUrl, transport }).resource(reviews)
    const all = await collect(resource.pages({ 'order[id]': 'desc' }, { mode: 'cursor' }))
    expect(all.map((p) => p.member.length)).toEqual([2, 1, 0])
  })

  test('partial pagination stops on an empty page', async () => {
    const transport = mockTransport().on('GET', '/reviews', ({ query }) => {
      const page = Number(query.get('page') ?? 1)
      return {
        body: {
          member: page === 1 ? [item(1)] : [],
          view: { '@id': '/x', next: `/reviews?page=${page + 1}` },
        },
      }
    })
    const resource = createClient({ baseUrl, transport }).resource(reviews)
    expect(await collect(resource.pages({ partial: true }))).toHaveLength(2)
  })

  test('stops when next repeats', async () => {
    const transport = mockTransport().on('GET', '/reviews', {
      body: { member: [item(1)], view: { '@id': '/x', next: '/reviews' } },
    })
    const resource = createClient({ baseUrl, transport }).resource(reviews)
    expect(await collect(resource.pages())).toHaveLength(2)
  })

  test('json format counts pages and stops on a short page', async () => {
    const transport = mockTransport().on('GET', '/reviews', ({ query }) => {
      const page = Number(query.get('page'))
      return {
        headers: { 'content-type': 'application/json' },
        body: page < 3 ? [{ id: 2 * page - 1 }, { id: 2 * page }] : [{ id: 5 }],
      }
    })
    const resource = createClient({ baseUrl, transport, format: 'json' }).resource(reviews)
    expect(await collect(resource.items({ itemsPerPage: 2 }))).toHaveLength(5)
    expect(transport.calls.map((c) => new URL(c.url).searchParams.get('page'))).toEqual([
      '1',
      '2',
      '3',
    ])
    await expect(collect(resource.pages(undefined, { mode: 'cursor' }))).rejects.toBeInstanceOf(
      UnsupportedInFormatError,
    )
  })
})

test('nextPage ignores next on empty pages', () => {
  expect(nextPage({ member: [], view: { '@id': '/x', next: '/y' } })).toBeUndefined()
  expect(nextPage({ member: [1], view: { '@id': '/x', next: '/y' } })).toBe('/y')
})
