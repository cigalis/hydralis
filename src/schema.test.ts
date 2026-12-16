import { describe, expect, test } from 'vitest'

import { createClient } from './client'
import { isHydralisError } from './errors'
import { defineResource } from './resource'
import { type StandardSchemaV1, isSchemaError } from './schema'
import { mockTransport } from './testing/mock-transport'

interface Book {
  title: string
  publishedAt: Date
}

/** A strict object schema: keeps only `title` and turns `publishedAt` into a Date. */
const bookSchema: StandardSchemaV1<unknown, Book> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) => {
      const v = value as Record<string, unknown>
      if (typeof v.title !== 'string') return { issues: [{ message: 'Required', path: ['title'] }] }
      return { value: { title: v.title, publishedAt: new Date(String(v.publishedAt)) } }
    },
  },
}

const books = defineResource<{ item: Book; write: { title: string } }>({
  path: '/books',
  schemas: { item: bookSchema, write: bookSchema },
})
const raw = { '@id': '/books/1', '@type': 'Book', title: 'Dune', publishedAt: '1965-08-01' }

function setup() {
  const transport = mockTransport()
  return {
    transport,
    resource: createClient({ baseUrl: 'https://api.test', transport }).resource(books),
  }
}

describe('schemas', () => {
  test('responses are parsed; JSON-LD keys survive strict schemas', async () => {
    const { transport, resource } = setup()
    transport.on('GET', '/books/1', { body: raw }).on('GET', '/books', { body: { member: [raw] } })
    const book = await resource.get(1)
    expect(book.publishedAt).toBeInstanceOf(Date)
    expect(book['@id']).toBe('/books/1')
    expect((await resource.list()).member[0]?.publishedAt).toBeInstanceOf(Date)
  })

  test('an invalid response throws a SchemaError', async () => {
    const { transport, resource } = setup()
    transport.on('GET', '/books/1', { body: { '@id': '/books/1' } })
    const error: unknown = await resource.get(1).catch((e: unknown) => e)
    expect(isSchemaError(error) && isHydralisError(error)).toBe(true)
    expect(error).toMatchObject({
      target: 'response',
      message: 'Invalid response: title: Required',
    })
  })

  test('an invalid request body is rejected before sending', async () => {
    const { transport, resource } = setup()
    await expect(resource.create({} as { title: string })).rejects.toMatchObject({
      target: 'request',
    })
    expect(transport.calls).toHaveLength(0)
  })
})
