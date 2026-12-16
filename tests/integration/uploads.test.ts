import { describe, expect, it } from 'vitest'

import { createClient, defineResource, presignedUpload, toFormData } from '../../src'
import { api, baseUrl, send } from './api'

describe('uploads', () => {
  it('uploads a file with multipart/form-data', async () => {
    const form = new FormData()
    form.append('file', new Blob(['hello multipart'], { type: 'text/plain' }), 'hello.txt')
    const { status, body } = await api('/media_objects', { method: 'POST', body: form })
    expect(status).toBe(201)
    expect(body.contentUrl).toMatch(/^\/media\/hello-.+\.txt$/)

    const file = await fetch(new URL(body.contentUrl, baseUrl))
    expect(await file.text()).toBe('hello multipart')
  })

  it('rejects a multipart request without a file with 422', async () => {
    const form = new FormData()
    form.append('other', 'value')
    const { status, body } = await api('/media_objects', { method: 'POST', body: form })
    expect(status).toBe(422)
    expect(body.violations[0].propertyPath).toBe('file')
  })

  it('uploads to S3 with a presigned URL, then creates a document', async () => {
    const presign = await send(
      'POST',
      '/uploads/presign',
      { filename: 'report.txt', contentType: 'text/plain' },
      'application/json',
    )
    expect(presign.status).toBe(200)
    const { url, method, headers, key } = presign.body
    expect(method).toBe('PUT')
    expect(key).toMatch(/\/report\.txt$/)

    const upload = await fetch(url, { method, headers, body: 'hello S3' })
    expect(upload.status).toBe(200)

    const document = await send('POST', '/documents', { key, filename: 'report.txt' })
    expect(document.status).toBe(201)
    expect(document.body).toMatchObject({ '@type': 'Document', key, filename: 'report.txt' })
  })

  it('uploads with the library: multipart and presigned', async () => {
    const client = createClient({ baseUrl })
    const media = client.resource(
      defineResource<{ item: { contentUrl: string } }>({ path: '/media_objects' }),
    )
    const created = await media.create(
      toFormData({ file: new File(['lib multipart'], 'lib.txt', { type: 'text/plain' }) }),
    )
    expect(created.contentUrl).toMatch(/^\/media\/lib-.+\.txt$/)

    const file = new File(['lib S3'], 'lib.txt', { type: 'text/plain' })
    const { key } = await presignedUpload(client, file, { presign: '/uploads/presign' })
    const documents = client.resource(
      defineResource<{ item: { key: string }; write: { key: string; filename: string } }>({
        path: '/documents',
      }),
    )
    expect(await documents.create({ key: String(key), filename: 'lib.txt' })).toMatchObject({ key })
  })
})
