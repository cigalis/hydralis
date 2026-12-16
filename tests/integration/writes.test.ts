import { describe, expect, it } from 'vitest'

import { api, newBook, send } from './api'

describe('writes', () => {
  it('creates, patches, replaces and deletes a book', async () => {
    const created = await send('POST', '/books', newBook)
    expect(created.status).toBe(201)
    const iri: string = created.body['@id']

    const patched = await send('PATCH', iri, { price: 12.5 }, 'application/merge-patch+json')
    expect(patched.status).toBe(200)
    expect(patched.body).toMatchObject({ title: newBook.title, price: 12.5 })

    // PUT is a full replacement: omitted fields are reset, so required ones fail validation.
    const partialPut = await send('PUT', iri, { title: 'Replaced' })
    expect(partialPut.status).toBe(422)
    const put = await send('PUT', iri, { ...newBook, title: 'Replaced' })
    expect(put.status).toBe(200)
    expect(put.body.title).toBe('Replaced')

    expect((await api(iri, { method: 'DELETE' })).status).toBe(204)
    expect((await api(iri)).status).toBe(404)
  })

  it('rejects PATCH without merge-patch+json with 415', async () => {
    const { status, contentType } = await send(
      'PATCH',
      '/books/1',
      { price: 1 },
      'application/json',
    )
    expect(status).toBe(415)
    expect(contentType).toContain('application/problem+json')
  })

  it('returns violations with 422', async () => {
    const { status, contentType, body } = await send('POST', '/books', {
      ...newBook,
      title: '',
      price: -1,
    })
    expect(status).toBe(422)
    expect(contentType).toContain('application/problem+json')
    expect(body['@type']).toBe('ConstraintViolation')
    expect(body.violations).toEqual([
      expect.objectContaining({
        propertyPath: 'title',
        message: expect.any(String),
        code: expect.any(String),
      }),
      expect.objectContaining({
        propertyPath: 'price',
        message: expect.any(String),
        code: expect.any(String),
      }),
    ])
  })

  it('rejects an enum value outside the Choice constraint with 422', async () => {
    const { status, body } = await send('POST', '/books', { ...newBook, genre: 'poetry' })
    expect(status).toBe(422)
    expect(body.violations[0].propertyPath).toBe('genre')
  })
})
