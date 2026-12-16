import { describe, expect, test } from 'vitest'

import { generate } from '../../src/codegen/generate'

const item = (ref: string) => ({
  allOf: [
    { $ref: '#/components/schemas/HydraItemBaseSchema' },
    { $ref: `#/components/schemas/${ref}` },
  ],
})
const ok = (schema: object) => ({
  responses: { '200': { content: { 'application/ld+json': { schema } } } },
})
const body = (type: string, schema: object) => ({ content: { [type]: { schema } } })

/** A `Book` resource with a `/books` collection and a `/books/{isbn}` item. */
function openapi(fields: object, extra: Record<string, object> = {}) {
  return {
    openapi: '3.2.0',
    paths: {
      '/books': {
        get: {
          tags: ['Book'],
          ...ok({
            allOf: [
              { $ref: '#/components/schemas/HydraCollectionBaseSchema' },
              { type: 'object', properties: { member: { type: 'array', items: item('Book') } } },
            ],
          }),
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer' } },
            { name: 'itemsPerPage', in: 'query', schema: { type: 'integer' } },
            { name: 'title', in: 'query', schema: { type: 'string' } },
            {
              name: 'order[title]',
              in: 'query',
              schema: { type: 'string', enum: ['asc', 'desc'] },
            },
            { name: 'genre[]', in: 'query', schema: { type: 'array', items: { type: 'string' } } },
            {
              name: 'publishedAt[after]',
              in: 'query',
              schema: { type: 'string', format: 'date-time' },
            },
          ],
        },
        post: {
          tags: ['Book'],
          requestBody: body('application/ld+json', { $ref: '#/components/schemas/BookWrite' }),
        },
      },
      '/books/{isbn}': {
        get: ok(item('Book')),
        patch: {
          requestBody: body('application/merge-patch+json', {
            $ref: '#/components/schemas/BookWrite',
          }),
        },
        delete: {},
      },
      ...extra,
    },
    components: {
      schemas: {
        HydraItemBaseSchema: { type: 'object' },
        HydraCollectionBaseSchema: { type: 'object' },
        Book: { type: 'object', ...fields },
        BookWrite: {
          type: 'object',
          required: ['title'],
          properties: { title: { type: 'string' } },
        },
        Author: { type: 'object', properties: { name: { type: 'string' } } },
        AuthorItem: item('Author'),
      },
    },
  }
}

const hydra = {
  supportedClass: [
    {
      '@id': '#Book',
      title: 'Book',
      supportedProperty: [
        { property: { label: 'author', range: '#Author', 'owl:maxCardinality': 1 } },
        { property: { label: 'tags', range: '#Tag' } },
        { property: { label: 'reviews', range: '#Review' } },
      ],
    },
    { '@id': '#Author', title: 'Author', supportedProperty: [] },
  ],
}

const authors = {
  '/authors/{id}': { get: { tags: ['Author'], ...ok(item('Author')) } },
}

function book(properties: object, required: string[] = [], extra = {}): string {
  return generate({ openapi: openapi({ properties, required }, extra), hydra })
}

describe('generate', () => {
  test('emits the resource definition', () => {
    const out = book({ title: { type: 'string' } })
    expect(out).toContain(`import { defineResource } from '@cigalis/hydralis'`)
    expect(out).toContain(
      `export const books = defineResource<{ item: Book; write: BookWrite; patch: BookPatch; filters: BookFilters; operations: 'get' | 'list' | 'create' | 'update' | 'delete' }>({
  path: '/books',
  itemPath: '/books/{id}',
  operations: ['get', 'list', 'create', 'update', 'delete'],
})`,
    )
    expect(out).toContain('export const resources = {\n  books,\n} as const')
  })

  test('maps nullable types, enums, dates and required fields', () => {
    const out = book(
      {
        title: { type: 'string' },
        rating: { type: ['integer', 'null'] },
        letter: { enum: ['a', "b'c"], type: ['string', 'null'] },
        publishedAt: { type: 'string', format: 'date-time' },
        'odd-name': { type: 'boolean' },
      },
      ['title', 'rating'],
    )
    // Required but nullable: API Platform omits null fields from responses.
    expect(out).toContain(`export interface Book {
  title: string
  rating?: number | null
  letter?: 'a' | 'b\\'c' | null
  publishedAt?: string
  'odd-name'?: boolean
}`)
  })

  test('types IRIs with their Hydra target', () => {
    const out = book(
      {
        author: { anyOf: [{ type: 'string', format: 'iri-reference' }, { type: 'null' }] },
        tags: { type: 'array', items: { type: 'string', format: 'iri-reference' } },
        reviews: { type: 'string', format: 'iri-reference' },
      },
      [],
      authors,
    )
    expect(out).toContain('author?: Iri<Author> | null')
    // No emitted type for the `Tag` class.
    expect(out).toContain('tags?: Iri[]')
    // A single IRI on a to-many property links to a collection, not to an item.
    expect(out).toContain('reviews?: Iri\n')
  })

  test('reads hydra:-prefixed documentation', () => {
    const prefixed = {
      'hydra:supportedClass': [
        {
          '@id': '#Book',
          'hydra:title': 'Book',
          'hydra:supportedProperty': [
            {
              'hydra:property': {
                'rdfs:label': 'author',
                'rdfs:range': '#Author',
                'owl:maxCardinality': 1,
              },
            },
          ],
        },
        { '@id': '#Author', 'hydra:title': 'Author' },
      ],
    }
    const out = generate({
      openapi: openapi(
        { properties: { author: { type: 'string', format: 'iri-reference' } } },
        authors,
      ),
      hydra: prefixed,
    })
    expect(out).toContain('author?: Iri<Author>')
  })

  test('types embedded JSON-LD objects as items', () => {
    const out = book({ author: { $ref: '#/components/schemas/AuthorItem' } }, [], authors)
    expect(out).toContain('author?: Item<{\n    name?: string\n  }>')
  })

  test('makes every merge-patch field optional', () => {
    expect(book({})).toContain('export interface BookPatch {\n  title?: string\n}')
    expect(book({})).toContain('export interface BookWrite {\n  title: string\n}')
  })

  test('emits filters by exact parameter name, without pagination parameters', () => {
    expect(book({})).toContain(`export interface BookFilters {
  title?: string
  'order[title]'?: 'asc' | 'desc'
  'genre[]'?: string[]
  'publishedAt[after]'?: string | Date
}`)
  })

  test('rejects documents without paths', () => {
    expect(() => generate({ openapi: {}, hydra })).toThrow(TypeError)
  })
})
