import { expect, test } from 'vitest'

import { serializeQuery } from './query'

test('serializes API Platform filters', () => {
  const params = serializeQuery({
    title: 'dune',
    'order[title]': 'asc',
    order: { publishedAt: 'desc' },
    'price[gt]': 10,
    'price[between]': [10, 20],
    genre: ['sf', 'fantasy'],
    'tags[]': ['a'],
    'publishedAt[after]': new Date('2020-01-01T00:00:00Z'),
    'exists[isbn]': true,
    'author.name': 'Herbert',
    skipped: undefined,
    alsoSkipped: null,
  })
  expect([...params]).toEqual([
    ['title', 'dune'],
    ['order[title]', 'asc'],
    ['order[publishedAt]', 'desc'],
    ['price[gt]', '10'],
    ['price[between]', '10..20'],
    ['genre[]', 'sf'],
    ['genre[]', 'fantasy'],
    ['tags[]', 'a'],
    ['publishedAt[after]', '2020-01-01T00:00:00.000Z'],
    ['exists[isbn]', 'true'],
    ['author.name', 'Herbert'],
  ])
})
