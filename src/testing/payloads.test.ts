import { describe, expect, test } from 'vitest'

import { createClient } from '../client'
import { isHttpError, isValidationError } from '../errors'
import { defineResource } from '../resource'
import { hydraCollection, hydraItem, mockTransport, problem, violations } from './index'

const books = defineResource<{ item: { title: string } }>({ path: '/books' })

async function collect<T>(iterator: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = []
  for await (const value of iterator) out.push(value)
  return out
}

describe('payload builders', () => {
  test('page pagination drives pages(), prefixed or not', async () => {
    for (const prefixed of [false, true]) {
      const transport = mockTransport().on('GET', '/books', ({ query }) => {
        const page = Number(query.get('page') ?? 1)
        return {
          body: hydraCollection(
            [hydraItem(`/books/${page}`, { title: `t${page}` }, { type: 'Book' })],
            {
              id: '/books',
              totalItems: 3,
              page,
              pages: 3,
              prefixed,
            },
          ),
        }
      })
      const resource = createClient({ baseUrl: 'https://api.test', transport }).resource(books)
      const titles = (await collect(resource.items())).map((b) => b.title)
      expect(titles).toEqual(['t1', 't2', 't3'])
    }
  })

  test('problems and violations become typed errors', async () => {
    const transport = mockTransport()
      .on('GET', '/books/1', problem(404, 'Not found'))
      .on('POST', '/books', violations([{ propertyPath: 'title', message: 'Required' }]))
    const resource = createClient({ baseUrl: 'https://api.test', transport }).resource(books)
    const notFound: unknown = await resource.get(1).catch((e: unknown) => e)
    expect(isHttpError(notFound) && notFound.status).toBe(404)
    const invalid: unknown = await resource.create({}).catch((e: unknown) => e)
    expect(isValidationError(invalid) && invalid.violationsByField().title?.[0]?.message).toBe(
      'Required',
    )
  })
})
