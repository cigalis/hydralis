import { describe, expect, it } from 'vitest'

import { api } from './api'

const ids = (body: any): number[] => body.member.map((item: { id: number }) => item.id)

describe('collections', () => {
  it('uses unprefixed Hydra keys', async () => {
    const { status, body } = await api('/books')
    expect(status).toBe(200)
    expect(body['@type']).toBe('Collection')
    expect(body.member).toHaveLength(30)
    expect(body.totalItems).toBe(45)
    expect(body.view).toMatchObject({
      '@id': '/books?page=1',
      first: '/books?page=1',
      last: '/books?page=2',
      next: '/books?page=2',
    })
    expect(body.search['@type']).toBe('IriTemplate')
    expect(Object.keys(body).some((key) => key.startsWith('hydra:'))).toBe(false)
  })

  it('serializes collection relations as IRIs and item relations as embedded objects', async () => {
    const list = await api('/books?itemsPerPage=1')
    expect(list.body.member[0].author).toBe('/authors/2')
    const item = await api('/books/1')
    expect(item.body.author).toEqual({
      '@id': '/authors/2',
      '@type': 'Author',
      name: 'Isaac Asimov',
    })
  })

  it('omits null fields', async () => {
    const { body } = await api('/books/3')
    expect(body).not.toHaveProperty('isbn')
  })

  it('has no view on a single unfiltered page', async () => {
    const { body } = await api('/authors')
    expect(body.totalItems).toBe(5)
    expect(body).not.toHaveProperty('view')
  })
})

describe('page pagination', () => {
  it('follows next until the last page', async () => {
    const seen: number[] = []
    let next: string | undefined = '/books?itemsPerPage=20'
    let pages = 0
    while (next !== undefined) {
      const { body } = await api(next)
      seen.push(...ids(body))
      next = body.view.next
      pages++
    }
    expect(pages).toBe(3)
    expect(seen).toEqual(Array.from({ length: 45 }, (_, i) => i + 1))
  })

  it('drops totalItems, first and last with partial pagination', async () => {
    const { body } = await api('/books?partial=true&itemsPerPage=40&page=2')
    expect(body).not.toHaveProperty('totalItems')
    expect(ids(body)).toEqual([41, 42, 43, 44, 45])
    expect(Object.keys(body.view)).toEqual(['@id', '@type', 'previous'])
  })

  it('returns everything without a view when the client disables pagination', async () => {
    const { body } = await api('/books?pagination=false')
    expect(body.member).toHaveLength(45)
    expect(body).not.toHaveProperty('view')
  })
})

describe('cursor pagination', () => {
  it('always has next and previous, and ends on an empty page', async () => {
    const seen: number[] = []
    let next = '/reviews'
    for (;;) {
      const { body } = await api(next)
      // next and previous are present even on the empty page past the end.
      expect(body.view).toHaveProperty('next')
      expect(body.view).toHaveProperty('previous')
      expect(body).not.toHaveProperty('totalItems')
      if (body.member.length === 0) break
      seen.push(...ids(body))
      next = body.view.next
    }
    expect(seen).toEqual(Array.from({ length: 25 }, (_, i) => 25 - i))
  })
})

describe('filters', () => {
  it.each([
    ['title=Book%201', 10],
    ['genre=fantasy', 9],
    ['genre[]=fantasy&genre[]=romance', 18],
    ['price[gt]=60', 5],
    ['price[gte]=60', 6],
    ['price[lt]=3', 1],
    ['price[lte]=3', 2],
    ['price[ne]=1.5', 44],
    ['price[between]=3..6', 3],
    ['publishedAt[after]=2003-06-01', 4],
    ['publishedAt[strictly_after]=2003-08-01', 1],
    ['publishedAt[before]=2000-03-01', 3],
    ['publishedAt[strictly_before]=2000-03-01', 2],
    ['exists[isbn]=false', 15],
    ['exists[isbn]=true', 30],
    ['author.name=asimov', 9],
  ])('%s matches %i books', async (query, total) => {
    const { status, body } = await api(`/books?${query}`)
    expect(status).toBe(200)
    expect(body.totalItems).toBe(total)
  })

  it('sorts', async () => {
    const { body } = await api('/books?order[title]=desc&itemsPerPage=2')
    expect(ids(body)).toEqual([45, 44])
  })

  it('rejects an invalid sort direction with 422', async () => {
    const { status, body } = await api('/books?order[title]=sideways')
    expect(status).toBe(422)
    expect(body.violations[0].propertyPath).toBe('order[title]')
  })

  it('ignores an invalid date filter value in 5.0', async () => {
    const { status, body } = await api('/books?publishedAt[after]=not-a-date')
    expect(status).toBe(200)
    expect(body.totalItems).toBe(45)
  })
})
