import { describe, expect, test } from 'vitest'

import { createClient } from './client'
import { TimeoutError } from './errors'
import { mockTransport } from './testing/mock-transport'
import type { Transport } from './transport'
import { presignedUpload, toFormData } from './upload'

describe('toFormData', () => {
  test('appends files, arrays, nested objects and dates', () => {
    const file = new File(['x'], 'a.txt', { type: 'text/plain' })
    const form = toFormData({
      file,
      tags: ['a', 'b'],
      meta: { lang: 'en' },
      at: new Date('2026-01-01T00:00:00Z'),
      skip: null,
      n: 1,
    })
    expect((form.get('file') as File).name).toBe('a.txt')
    expect(form.getAll('tags[]')).toEqual(['a', 'b'])
    expect(form.get('meta[lang]')).toBe('en')
    expect(form.get('at')).toBe('2026-01-01T00:00:00.000Z')
    expect(form.has('skip')).toBe(false)
    expect(form.get('n')).toBe('1')
  })

  test('indexes arrays of objects so PHP keeps each object whole', () => {
    const form = toFormData({ tags: [{ a: 1, b: 2 }, { a: 3 }] })
    expect([...form.keys()]).toEqual(['tags[0][a]', 'tags[0][b]', 'tags[1][a]'])
  })
})

// Resolves after 30 ms unless aborted first.
const slow: Transport = (request) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve({ status: 200, headers: new Headers(), body: '' }), 30)
    request.signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(request.signal?.reason)
    })
  })
const signUpload = async () => ({ url: 'https://s3.test/up' })

describe('presignedUpload', () => {
  test('signs through the API, then uploads without credentials', async () => {
    const transport = mockTransport()
      .on('POST', '/uploads/presign', {
        body: {
          url: 'https://s3.test/bucket/k/a.txt?sig=1',
          method: 'PUT',
          headers: { 'content-type': 'text/plain' },
          key: 'k/a.txt',
        },
      })
      .on('PUT', '/bucket/k/a.txt', { status: 200 })
    const client = createClient({
      baseUrl: 'https://api.test',
      transport,
      headers: { authorization: 'Bearer t' },
      interceptors: { request: [(r) => (r.headers.set('x-intercepted', '1'), r)] },
    })
    const file = new File(['hello'], 'a.txt', { type: 'text/plain' })
    const signed = await presignedUpload(client, file, { presign: '/uploads/presign' })

    expect(signed.key).toBe('k/a.txt')
    const [presign, upload] = transport.calls
    expect(JSON.parse(presign?.body as string)).toEqual({
      filename: 'a.txt',
      contentType: 'text/plain',
    })
    expect(presign?.headers.get('authorization')).toBe('Bearer t')
    expect(upload?.url).toBe('https://s3.test/bucket/k/a.txt?sig=1')
    expect(upload?.body).toBe(file)
    expect(upload?.headers.get('content-type')).toBe('text/plain')
    expect(upload?.headers.has('authorization')).toBe(false)
    expect(upload?.headers.has('x-intercepted')).toBe(false)
  })

  test('the upload timeout replaces the client default', async () => {
    const client = createClient({ baseUrl: 'https://api.test', transport: slow, timeout: 5 })
    await expect(
      presignedUpload(client, new Blob(['x']), { presign: signUpload }),
    ).rejects.toBeInstanceOf(TimeoutError)
    await expect(
      presignedUpload(client, new Blob(['x']), { presign: signUpload, timeout: 1000 }),
    ).resolves.toEqual({ url: 'https://s3.test/up' })
  })

  test('accepts a presign function', async () => {
    const transport = mockTransport().on('PUT', '/up', { status: 204 })
    const client = createClient({ baseUrl: 'https://api.test', transport })
    const signed = await presignedUpload(client, new Blob(['x']), {
      presign: async (_, filename) => ({ url: 'https://s3.test/up', key: filename }),
    })
    expect(signed.key).toBe('blob')
    expect(transport.calls[0]?.method).toBe('PUT')
  })
})
