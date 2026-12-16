import { describe, expect, expectTypeOf, test } from 'vitest'

import { type Item, type Iri, type Ref, iriOf, isEmbedded, toCollection } from './jsonld'

interface Book {
  title: string
}

describe('toCollection', () => {
  test('keeps unprefixed keys', () => {
    const c = toCollection<Book>({
      '@id': '/books',
      member: [{ title: 'a' }],
      totalItems: 1,
      view: { '@id': '/books?page=1', next: '/books?page=2' },
    })
    expect(c.member).toEqual([{ title: 'a' }])
    expect(c.totalItems).toBe(1)
    expect(c.view?.next).toBe('/books?page=2')
  })

  test('unprefixes hydra keys, including view and search', () => {
    const c = toCollection<Book>({
      '@id': '/books',
      'hydra:member': [{ title: 'a' }],
      'hydra:totalItems': 3,
      'hydra:view': { '@id': '/books?page=1', 'hydra:next': '/books?page=2' },
      'hydra:search': {
        'hydra:template': '/books{?title}',
        'hydra:mapping': [
          { 'hydra:variable': 'title', 'hydra:property': 'title', 'hydra:required': false },
        ],
      },
    })
    expect(c.member).toHaveLength(1)
    expect(c.totalItems).toBe(3)
    expect(c.view?.next).toBe('/books?page=2')
    expect(c.search?.template).toBe('/books{?title}')
    expect(c.search?.mapping[0]?.variable).toBe('title')
    expect(c).not.toHaveProperty('hydra:member')
  })

  test('wraps plain JSON arrays', () => {
    expect(toCollection<Book>([{ title: 'a' }])).toEqual({ member: [{ title: 'a' }] })
  })

  test('rejects non-collections', () => {
    expect(() => toCollection(null)).toThrow(TypeError)
    expect(() => toCollection({ title: 'a' })).toThrow(TypeError)
  })
})

describe('refs', () => {
  const embedded: Item<Book> = { '@id': '/books/1', '@type': 'Book', title: 'a' }

  test('iriOf returns the IRI of an IRI or an embedded item', () => {
    expect(iriOf<Book>('/books/1')).toBe('/books/1')
    expect(iriOf(embedded)).toBe('/books/1')
  })

  test('isEmbedded narrows', () => {
    const ref: Ref<Book> = embedded
    expect(isEmbedded(ref)).toBe(true)
    expect(isEmbedded<Book>('/books/1')).toBe(false)
    if (isEmbedded(ref)) expectTypeOf(ref.title).toEqualTypeOf<string>()
  })

  test('Iri carries its target type', () => {
    expectTypeOf<Iri<Book>>().toExtend<string>()
    expectTypeOf(iriOf(embedded)).toEqualTypeOf<Iri<Book>>()
  })
})
