import { expect, test } from 'vitest'

import { query } from './query'
import { defineResource } from './resource'

const books = defineResource<{
  item: { title: string }
  filters: {
    title?: string
    'genre[]'?: ('sf' | 'fantasy')[]
    'order[title]'?: 'asc' | 'desc'
    'price[gt]'?: number
    'price[between]'?: string
    'publishedAt[after]'?: string | Date
    'exists[isbn]'?: boolean
  }
}>({ path: '/books' })

test('builds exact parameter names', () => {
  const built = query(books)
    .where('title', 'dune')
    .where('genre[]', ['sf'])
    .order('title', 'desc')
    .compare('price', 'gt', 10)
    .compare('publishedAt', 'after', new Date(0))
    .exists('isbn', false)
    .where('page', 2)
    .raw('custom', 'x')
    .build()
  expect(built).toEqual({
    title: 'dune',
    'genre[]': ['sf'],
    'order[title]': 'desc',
    'price[gt]': 10,
    'publishedAt[after]': new Date(0),
    'exists[isbn]': false,
    page: 2,
    custom: 'x',
  })
})

test('rejects unknown filters at the type level', () => {
  const q = query(books)
  // @ts-expect-error: no such filter
  q.where('author', 'x')
  // @ts-expect-error: no order filter on price
  q.order('price', 'asc')
  // @ts-expect-error: no `lt` comparison on price
  q.compare('price', 'lt', 1)
  // @ts-expect-error: wrong value type
  q.compare('price', 'gt', 'ten')
  expect(q.build()).toBeTypeOf('object')
})

test('untyped queries accept any field', () => {
  expect(query().order('anything', 'asc').compare('n', 'lte', 3).build()).toEqual({
    'order[anything]': 'asc',
    'n[lte]': 3,
  })
})
